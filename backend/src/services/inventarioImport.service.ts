import { db } from '../config/supabase.js';
import { RECURSO_POR_ID, type ColDef, type RecursoDef, type RecursoId } from '../config/inventario.js';
import { ESQUEMAS_IMPORT } from '../schemas/inventario.schema.js';
import type { UsuarioActual } from '../types/ticket.js';
import { AppError } from '../utils/errores.js';
import { lanzar, traerTodo } from './inventario.service.js';

// Carga de Excel. Funciona en dos tiempos: primero se PLANIFICA (qué se crearía, qué cambiaría,
// qué trae errores) sin tocar nada, y solo después, si el administrador confirma, se APLICA.
// Importante: cargar un archivo nunca borra lo que ya está en el inventario.

type Fila = Record<string, unknown>;
export interface FilaEntrante {
  fila: number;
  valores: Fila;
}
export interface Cambio {
  campo: string;
  antes: unknown;
  despues: unknown;
}
interface Candidato {
  fila: number;
  etiqueta: string;
  id?: number; // existe → se modifica
  valores: Fila; // lo que trae el archivo (ya con ids en lugar de códigos)
  parche: Fila; // solo lo que cambia
  cambios: Cambio[];
  final: Fila; // cómo quedaría la fila completa
}
export interface Plan {
  nuevos: Candidato[];
  modificados: Candidato[];
  sinCambios: number;
  errores: { fila: number; mensaje: string }[];
}
export interface Referencias {
  usuarios: Map<string, number>; // código en minúsculas → id
  licencias: Map<string, number>;
  usuarioCodigo: Map<number, string>;
  licenciaCodigo: Map<number, string>;
}

const minus = (v: unknown) => String(v ?? '').trim().toLowerCase();
const nulo = (v: unknown) => (v === undefined || v === '' ? null : v);
const igual = (a: unknown, b: unknown): boolean => {
  const x = nulo(a);
  const y = nulo(b);
  if (x === null || y === null) return x === y;
  if (typeof x === 'number' || typeof y === 'number') return Number(x) === Number(y);
  return String(x) === String(y);
};
const esVigente = (f: Fila) => f.activo !== false && !f.fecha_retiro && !f.fecha_cambio && !f.fecha_devolucion;

// ---------- 1. Validar cada fila con las reglas de config/inventario.ts ----------
export function validarFilas(recurso: RecursoDef, entrantes: FilaEntrante[]) {
  const etiquetaDe = new Map(recurso.columnas.map((c) => [c.claveImport ?? c.clave, c.etiquetaImport ?? c.etiqueta]));
  const validas: FilaEntrante[] = [];
  const errores: Plan['errores'] = [];
  for (const e of entrantes) {
    const r = ESQUEMAS_IMPORT[recurso.id].safeParse(e.valores);
    if (!r.success) {
      const i = r.error.issues[0];
      const col = etiquetaDe.get(String(i.path[0])) ?? String(i.path[0] ?? '');
      errores.push({ fila: e.fila, mensaje: `${col}: ${i.message}` });
    } else validas.push({ fila: e.fila, valores: r.data as Fila });
  }
  return { validas, errores };
}

// ---------- 2. Cambiar códigos (PSI-014, LPSi-002) por los ids de la base de datos ----------
function resolver(recurso: RecursoDef, valores: Fila, refs: Referencias): { valores: Fila; error?: string } {
  const salida: Fila = { ...valores };
  for (const c of recurso.columnas.filter((x) => x.tipo === 'relacion')) {
    const ci = c.claveImport ?? c.clave;
    if (!(ci in salida)) continue;
    const codigo = salida[ci];
    delete salida[ci];
    if (codigo === null || codigo === undefined) {
      if (c.obligatorio) return { valores: salida, error: `${c.etiquetaImport ?? c.etiqueta}: es obligatorio` };
      salida[c.clave] = null;
      continue;
    }
    const mapa = c.relacion === 'usuario' ? refs.usuarios : refs.licencias;
    const id = mapa.get(minus(codigo));
    if (id === undefined) {
      const donde = c.relacion === 'usuario' ? 'Usuarios' : 'Catálogo';
      return { valores: salida, error: `${c.etiquetaImport ?? c.etiqueta} "${codigo}" no existe: cárgalo primero en ${donde}` };
    }
    salida[c.clave] = id;
  }
  return { valores: salida };
}

// ---------- 3. Cómo se identifica "la misma fila" ----------
function claveFila(id: RecursoId, v: Fila): string | null {
  switch (id) {
    case 'equipos':
      return v.serial ? `${minus(v.serial)}|${v.fecha_instalacion ?? ''}` : null;
    case 'licencias':
      return v.usuario_id && v.licencia_id ? `${v.usuario_id}|${v.licencia_id}|${v.fecha_asignacion ?? ''}` : null;
    case 'usuarios':
      return v.codigo ? `c:${minus(v.codigo)}` : v.correo ? `e:${minus(v.correo)}` : null;
    case 'catalogo':
      return v.codigo ? `c:${minus(v.codigo)}` : v.nombre ? `n:${minus(v.nombre)}` : null;
  }
}
// Las claves con las que una fila YA existente puede ser encontrada
function clavesExistente(id: RecursoId, f: Fila): string[] {
  if (id === 'usuarios') return [`c:${minus(f.codigo)}`, `e:${minus(f.correo)}`];
  if (id === 'catalogo') return [`c:${minus(f.codigo)}`, `n:${minus(f.nombre)}`];
  return [claveFila(id, f) ?? ''];
}
// Las claves por las que se intenta encontrar la fila que llega (la más específica primero)
function clavesBusqueda(id: RecursoId, v: Fila): string[] {
  if (id === 'usuarios') return [v.codigo ? `c:${minus(v.codigo)}` : '', v.correo ? `e:${minus(v.correo)}` : ''].filter(Boolean);
  if (id === 'catalogo') return [v.codigo ? `c:${minus(v.codigo)}` : '', v.nombre ? `n:${minus(v.nombre)}` : ''].filter(Boolean);
  const k = claveFila(id, v);
  return k ? [k] : [];
}

function etiquetaFila(id: RecursoId, original: Fila, valores: Fila): string {
  switch (id) {
    case 'equipos':
      return String(valores.serial ?? original.serial ?? '(sin serial)');
    case 'licencias':
      return `${original.usuario_codigo ?? '?'} · ${original.licencia_codigo ?? '?'}`;
    default:
      return String(valores.nombre ?? valores.codigo ?? '(sin nombre)');
  }
}

function textoValor(c: ColDef | undefined, v: unknown, refs: Referencias): unknown {
  if (v === null || v === undefined) return null;
  if (c?.tipo === 'relacion') {
    const mapa = c.relacion === 'usuario' ? refs.usuarioCodigo : refs.licenciaCodigo;
    return mapa.get(Number(v)) ?? v;
  }
  if (c?.tipo === 'seleccion') return c.opciones?.find((o) => o.valor === v)?.etiqueta ?? v;
  return v;
}

// ---------- 4. Planificar (no escribe nada) ----------
export function planificar(recurso: RecursoDef, existentes: Fila[], entrantes: FilaEntrante[], refs: Referencias): Plan {
  const { validas, errores } = validarFilas(recurso, entrantes);
  const plan: Plan = { nuevos: [], modificados: [], sinCambios: 0, errores: [...errores] };
  const columna = new Map(recurso.columnas.map((c) => [c.clave, c]));

  const indice = new Map<string, Fila[]>();
  for (const f of existentes)
    for (const k of clavesExistente(recurso.id, f)) indice.set(k, [...(indice.get(k) ?? []), f]);
  const usados = new Set<number>();
  const vistos = new Map<string, number>(); // clave → fila del archivo (detecta repetidas)
  const candidatos: Candidato[] = [];

  for (const e of validas) {
    const original = e.valores;
    const res = resolver(recurso, original, refs);
    if (res.error) {
      plan.errores.push({ fila: e.fila, mensaje: res.error });
      continue;
    }
    const v = res.valores;
    const claves = clavesBusqueda(recurso.id, v);
    if (recurso.id === 'equipos' && claves.length === 0) {
      plan.errores.push({ fila: e.fila, mensaje: 'Serial interno: es obligatorio' });
      continue;
    }
    if (recurso.id === 'licencias' && claves.length === 0) {
      plan.errores.push({ fila: e.fila, mensaje: 'Falta el usuario o la licencia' });
      continue;
    }
    const miClave = claves[0];
    if (miClave) {
      const previa = vistos.get(miClave);
      if (previa !== undefined) {
        plan.errores.push({ fila: e.fila, mensaje: `Repetida: es la misma que la fila ${previa} del archivo` });
        continue;
      }
      vistos.set(miClave, e.fila);
    }

    let encontrada: Fila | undefined;
    for (const k of claves) {
      encontrada = (indice.get(k) ?? []).find((f) => !usados.has(Number(f.id)));
      if (encontrada) break;
    }
    const etiqueta = etiquetaFila(recurso.id, original, v);

    if (!encontrada) {
      // Fila nueva: deben venir las columnas obligatorias que no tienen valor por defecto
      const falta = recurso.columnas.find(
        (c) => c.obligatorio && c.porDefecto === undefined && (v[c.clave] === undefined || v[c.clave] === null)
      );
      if (falta) {
        plan.errores.push({ fila: e.fila, mensaje: `${falta.etiquetaImport ?? falta.etiqueta}: es obligatorio` });
        continue;
      }
      candidatos.push({ fila: e.fila, etiqueta, valores: v, parche: v, cambios: [], final: { ...v, activo: true } });
      continue;
    }

    usados.add(Number(encontrada.id));
    const parche: Fila = {};
    const cambios: Cambio[] = [];
    for (const [clave, nuevo] of Object.entries(v)) {
      const c = columna.get(clave);
      if (c?.soloCreacion) continue; // el código no se cambia
      if (!igual(encontrada[clave], nuevo)) {
        parche[clave] = nulo(nuevo);
        cambios.push({ campo: c?.etiqueta ?? clave, antes: textoValor(c, encontrada[clave], refs), despues: textoValor(c, nuevo, refs) });
      }
    }
    if (cambios.length === 0) {
      plan.sinCambios += 1;
      continue;
    }
    candidatos.push({ fila: e.fila, etiqueta, id: Number(encontrada.id), valores: v, parche, cambios, final: { ...encontrada, ...parche } });
  }

  // ---- Reglas que la base de datos también exige: se avisan ANTES, fila por fila ----
  const rechazar = (c: Candidato, mensaje: string) => plan.errores.push({ fila: c.fila, mensaje });
  let validos = candidatos.filter((c) => {
    const f = c.final;
    if (recurso.id === 'equipos' && f.fecha_retiro && f.fecha_instalacion && String(f.fecha_retiro) < String(f.fecha_instalacion)) {
      rechazar(c, 'La fecha de retiro es anterior a la fecha de instalación');
      return false;
    }
    if (recurso.id === 'licencias' && f.fecha_fin && f.fecha_asignacion && String(f.fecha_fin) < String(f.fecha_asignacion)) {
      rechazar(c, 'La fecha fin de licencia es anterior a la fecha de asignación');
      return false;
    }
    return true;
  });

  if (recurso.id === 'usuarios') {
    // el correo no se puede repetir (ni con otro usuario ya existente ni entre filas del archivo)
    const correoDe = new Map<string, number | string>();
    for (const f of existentes) correoDe.set(minus(f.correo), Number(f.id));
    const tocados = new Set(validos.filter((c) => c.id !== undefined).map((c) => c.id));
    for (const c of validos) if (c.id !== undefined) correoDe.set(minus(existentes.find((f) => f.id === c.id)?.correo), -1);
    validos = validos.filter((c) => {
      const correo = minus(c.final.correo);
      if (!correo) return true;
      const dueño = correoDe.get(correo);
      if (dueño !== undefined && dueño !== (c.id ?? -2) && !(dueño === -1 && c.id !== undefined && tocados.has(c.id))) {
        rechazar(c, `El correo ${correo} ya lo tiene otro usuario`);
        return false;
      }
      correoDe.set(correo, c.id ?? `n${c.fila}`);
      return true;
    });
  }

  if (recurso.id === 'equipos') {
    // un serial solo puede estar vigente en una fila: se mira cómo quedaría todo junto
    const modificadas = new Set(validos.filter((c) => c.id !== undefined).map((c) => c.id));
    const cuenta = new Map<string, number>();
    const suma = (f: Fila) => esVigente(f) && cuenta.set(minus(f.serial), (cuenta.get(minus(f.serial)) ?? 0) + 1);
    existentes.filter((f) => !modificadas.has(Number(f.id))).forEach(suma);
    validos.forEach((c) => suma(c.final));
    validos = validos.filter((c) => {
      if (esVigente(c.final) && (cuenta.get(minus(c.final.serial)) ?? 0) > 1) {
        rechazar(c, `El serial ${c.final.serial} quedaría vigente en más de una fila (falta registrar el retiro, cambio o devolución de la anterior)`);
        return false;
      }
      return true;
    });
  }

  plan.nuevos = validos.filter((c) => c.id === undefined);
  plan.modificados = validos.filter((c) => c.id !== undefined);
  plan.errores.sort((a, b) => a.fila - b.fila);
  return plan;
}

// Lo que se le muestra al administrador antes de confirmar
export function vistaPrevia(plan: Plan, limite = 40) {
  const corto = (c: Candidato) => ({ fila: c.fila, etiqueta: c.etiqueta, cambios: c.cambios });
  return {
    nuevos: plan.nuevos.length,
    modificados: plan.modificados.length,
    sinCambios: plan.sinCambios,
    errores: plan.errores.slice(0, 200),
    totalErrores: plan.errores.length,
    muestraNuevos: plan.nuevos.slice(0, limite).map(corto),
    muestraModificados: plan.modificados.slice(0, limite).map(corto),
  };
}

// ---------- 5. Datos que necesita la planificación ----------
export async function cargarContexto(recurso: RecursoDef): Promise<{ existentes: Fila[]; refs: Referencias }> {
  const existentes = await traerTodo<Fila>((a, b) =>
    db().from(recurso.tabla).select('*').order('id').range(a, b).returns<Fila[]>()
  );
  const usuarios = await traerTodo<{ id: number; codigo: string }>((a, b) =>
    db().from('inv_usuarios').select('id, codigo').order('id').range(a, b).returns<{ id: number; codigo: string }[]>()
  );
  const licencias = await traerTodo<{ id: number; codigo: string }>((a, b) =>
    db().from('inv_licencias_catalogo').select('id, codigo').order('id').range(a, b).returns<{ id: number; codigo: string }[]>()
  );
  const refs: Referencias = {
    usuarios: new Map(usuarios.map((u) => [minus(u.codigo), u.id])),
    licencias: new Map(licencias.map((l) => [minus(l.codigo), l.id])),
    usuarioCodigo: new Map(usuarios.map((u) => [u.id, u.codigo])),
    licenciaCodigo: new Map(licencias.map((l) => [l.id, l.codigo])),
  };
  return { existentes, refs };
}

// ---------- 6. Aplicar ----------
export async function aplicar(usuario: UsuarioActual, recurso: RecursoDef, plan: Plan, archivo?: string): Promise<void> {
  const total = plan.nuevos.length + plan.modificados.length;
  if (total === 0) return;

  // Un solo evento resume toda la carga (las filas no generan un evento cada una)
  const detalle = `${archivo ? `${archivo}: ` : ''}${plan.nuevos.length} nuevos, ${plan.modificados.length} modificados`;
  const { data: evento, error: e0 } = await db()
    .from('inv_eventos')
    .insert({ ambito: recurso.ambito, entidad: recurso.entidad, accion: 'carga', etiqueta: recurso.nombre, detalle, autor_id: usuario.id })
    .select('id')
    .single<{ id: number }>();
  if (e0) lanzar(e0);
  const cargaId = (evento as { id: number }).id;

  let aplicadas = 0;
  try {
    for (let i = 0; i < plan.nuevos.length; i += 200) {
      const lote = plan.nuevos.slice(i, i + 200).map((c) => ({ ...c.parche, editado_por: usuario.id, carga_id: cargaId }));
      const { error } = await db().from(recurso.tabla).insert(lote);
      if (error) lanzar(error);
      aplicadas += lote.length;
    }
    for (let i = 0; i < plan.modificados.length; i += 10) {
      await Promise.all(
        plan.modificados.slice(i, i + 10).map(async (c) => {
          const { error } = await db()
            .from(recurso.tabla)
            .update({ ...c.parche, editado_por: usuario.id, carga_id: cargaId })
            .eq('id', c.id as number);
          if (error) lanzar(error);
          aplicadas += 1;
        })
      );
    }
  } catch (e) {
    await db().from('inv_eventos').update({ detalle: `${detalle}. INTERRUMPIDA: solo se aplicaron ${aplicadas} de ${total} filas` }).eq('id', cargaId);
    if (e instanceof AppError) throw new AppError(e.status, `${e.message}. La carga se interrumpió: se aplicaron ${aplicadas} de ${total} filas.`);
    throw e;
  }
}

export const recursoDe = (id: RecursoId) => RECURSO_POR_ID[id];
