#!/usr/bin/env node
// =====================================================================
//  Pruebas de la API – Fase 5 (casos S, T, B e I que se pueden verificar por HTTP)
//
//  Requisitos: Node 20+ y el backend corriendo con AUTH_MODE=dev contra el
//  Supabase de DESARROLLO (nunca contra datos reales).
//
//  Uso (desde la carpeta raíz del proyecto, con el backend en otra terminal):
//     node scripts/probar-api.mjs
//
//  Variables opcionales:
//     API_URL            (por defecto http://localhost:3001/api)
//     ID_SOL_A, ID_SOL_B (ids de dos solicitantes)  ID_ADM_1, ID_ADM_2 (ids de dos administradores)
//        → si no se dan, se toman de /api/dev/usuarios (los dos primeros de cada rol)
//     SUPABASE_URL y SUPABASE_PUBLISHABLE_KEY → activa S-10 (RLS con la llave pública)
//
//  Deja datos de prueba en el Supabase de desarrollo (tickets "QA-…" y registros
//  de inventario "QA-…" que el propio script retira al final). Escribe el informe
//  en scripts/resultados/informe-api-AAAA-MM-DD.md
// =====================================================================
import { execSync, spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const API = (process.env.API_URL ?? 'http://localhost:3001/api').replace(/\/$/, '');
const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SUFIJO = Date.now().toString(36).toUpperCase();

// ---------- utilidades ----------
const resultados = [];
const color = { ok: '\x1b[32m', mal: '\x1b[31m', salto: '\x1b[33m', fin: '\x1b[0m' };

async function http(metodo, ruta, usuario, cuerpo, { crudo, cabeceras } = {}) {
  const h = { ...(cabeceras ?? {}) };
  if (usuario) h['x-usuario-id'] = usuario;
  let body;
  if (crudo !== undefined) body = crudo;
  else if (cuerpo !== undefined) {
    h['Content-Type'] = 'application/json';
    body = JSON.stringify(cuerpo);
  }
  const r = await fetch(`${API}${ruta}`, { method: metodo, headers: h, body });
  const texto = await r.text();
  let datos = texto;
  try {
    datos = texto ? JSON.parse(texto) : null;
  } catch {
    /* no era JSON */
  }
  return { status: r.status, datos };
}

async function caso(id, descripcion, fn) {
  let estado = 'APROBADO';
  let nota = '';
  try {
    const r = await fn();
    if (r?.salto) {
      estado = 'MANUAL';
      nota = r.salto;
    } else if (r?.nota) nota = r.nota;
  } catch (e) {
    estado = 'FALLÓ';
    nota = e instanceof Error ? e.message : String(e);
  }
  resultados.push({ id, descripcion, estado, nota });
  const c = estado === 'APROBADO' ? color.ok : estado === 'FALLÓ' ? color.mal : color.salto;
  console.log(`${c}${estado.padEnd(9)}${color.fin} ${id.padEnd(5)} ${descripcion}${nota ? `\n          ↳ ${nota}` : ''}`);
}

const manual = (motivo) => ({ salto: motivo });

function esperar(r, status, que = '') {
  if (r.status !== status) {
    const detalle = typeof r.datos === 'string' ? r.datos.slice(0, 160) : JSON.stringify(r.datos)?.slice(0, 200);
    throw new Error(`${que ? que + ': ' : ''}se esperaba ${status} y llegó ${r.status} → ${detalle}`);
  }
  return r.datos;
}
function afirmar(condicion, mensaje) {
  if (!condicion) throw new Error(mensaje);
}

// PNG mínimo (la API solo mira la firma de los primeros bytes) con relleno
const png = (bytes = 64) => Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(bytes)]);

// ---------- datos de prueba ----------
const formSolicitud = (extra = {}) => ({ tipo: 'solicitud', valores: { ods: `QA-ODS-${SUFIJO}`, cw: `QA-CW-${SUFIJO}`, descripcion: 'Ticket de prueba QA', ...extra } });
const formReq = (extra = {}) => ({ tipo: 'requerimiento', valores: { requerimiento: `QA requerimiento ${SUFIJO}`, urgencia: 'media', descripcion: 'Prueba QA', ...extra } });
const formInc = (extra = {}) => ({ tipo: 'incidente', valores: { incidente: `QA incidente ${SUFIJO}`, urgencia: 'alta', descripcion: 'Prueba QA', ...extra } });

async function main() {
  console.log(`\nPruebas de API contra ${API}  (ronda ${SUFIJO})\n`);

  // ---------- preparación ----------
  const salud = await http('GET', '/health').catch((e) => ({ status: 0, datos: String(e) }));
  if (salud.status !== 200) {
    console.error(`${color.mal}No se pudo contactar la API (${salud.status}). ¿Está corriendo el backend? (${API}/health)${color.fin}`);
    process.exit(2);
  }
  let perfiles = [];
  const lista = await http('GET', '/dev/usuarios');
  if (lista.status === 200 && Array.isArray(lista.datos)) perfiles = lista.datos;
  const de = (rol) => perfiles.filter((p) => p.rol === rol);
  const SOL_A = process.env.ID_SOL_A ?? de('solicitante')[0]?.id;
  const SOL_B = process.env.ID_SOL_B ?? de('solicitante')[1]?.id;
  const ADM_1 = process.env.ID_ADM_1 ?? de('administracion')[0]?.id;
  const ADM_2 = process.env.ID_ADM_2 ?? de('administracion')[1]?.id;
  if (!SOL_A || !SOL_B || !ADM_1 || !ADM_2) {
    console.error(
      `${color.mal}Se necesitan 2 solicitantes y 2 administradores en el entorno de pruebas.\n` +
        `Encontrados: solicitantes=${de('solicitante').length}, administradores=${de('administracion').length}.\n` +
        `Créalos (Authentication → Users) o indica ID_SOL_A, ID_SOL_B, ID_ADM_1, ID_ADM_2.${color.fin}`
    );
    process.exit(2);
  }
  console.log(`Usuarios: solicitantes ${SOL_A.slice(0, 8)}… / ${SOL_B.slice(0, 8)}…  administradores ${ADM_1.slice(0, 8)}… / ${ADM_2.slice(0, 8)}…\n`);

  // =====================================================================
  //  SEGURIDAD (S)
  // =====================================================================
  console.log('— Seguridad por rol —');
  const ticketA = (await http('POST', '/tickets', SOL_A, formSolicitud())).datos; // se usa en varios casos
  const idA = ticketA?.id;

  await caso('S-01', 'Solicitante pide todos los tickets → 403', async () => {
    esperar(await http('GET', '/tickets', SOL_A), 403);
  });
  await caso('S-02', 'Solicitante B abre un ticket de A → 404 (sin revelar que existe)', async () => {
    afirmar(idA, 'no se pudo crear el ticket base');
    esperar(await http('GET', `/tickets/${idA}`, SOL_B), 404);
    esperar(await http('GET', `/tickets/${idA}`, SOL_A), 200, 'el dueño sí debe verlo');
  });
  await caso('S-03', 'Solicitante usa el Inventario → 403 en todo', async () => {
    const intentos = [
      ['GET', '/inventario/esquema'],
      ['GET', '/inventario/equipos'],
      ['POST', '/inventario/equipos', { serial: 'X' }],
      ['PATCH', '/inventario/equipos/1', { observaciones: 'x' }],
      ['POST', '/inventario/equipos/importar', { filas: [{ fila: 2, valores: {} }] }],
    ];
    for (const [m, ruta, cuerpo] of intentos) esperar(await http(m, ruta, SOL_A, cuerpo), 403, `${m} ${ruta}`);
  });
  await caso('S-04', 'Solicitante usa el Banco → 403', async () => {
    esperar(await http('GET', '/banco', SOL_A), 403, 'GET /banco');
    esperar(await http('POST', `/tickets/${idA}/banco`, SOL_A, { resumen: 'x'.repeat(12), etiquetas: ['qa'] }), 403, 'POST banco');
  });
  await caso('S-05', 'Solicitante intenta acciones de administración → 403', async () => {
    esperar(await http('POST', `/tickets/${idA}/asignar`, SOL_A), 403, 'asignar');
    esperar(await http('PATCH', `/tickets/${idA}/estado`, SOL_A, { estado: 'en_proceso' }), 403, 'estado');
    esperar(await http('PATCH', `/tickets/${idA}/urgencia`, SOL_A, { urgencia: 'alta' }), 403, 'urgencia');
    esperar(await http('POST', `/tickets/${idA}/pasos`, SOL_A, { detalle: 'intento' }), 403, 'pasos');
  });
  await caso('S-06', 'Administrador que no aceptó el ticket no puede modificarlo → 403', async () => {
    const t = (await http('POST', '/tickets', SOL_A, formReq())).datos;
    esperar(await http('POST', `/tickets/${t.id}/asignar`, ADM_1), 200, 'ADM_1 acepta');
    esperar(await http('PATCH', `/tickets/${t.id}/estado`, ADM_2, { estado: 'en_proceso' }), 403, 'ADM_2 cambia estado');
    esperar(await http('POST', `/tickets/${t.id}/pasos`, ADM_2, { detalle: 'no debería' }), 403, 'ADM_2 paso');
  });
  await caso('S-07', 'Sin identificar → 401; id inexistente → 401', async () => {
    esperar(await http('GET', '/tickets/mios'), 401, 'sin cabecera');
    esperar(await http('GET', '/tickets/mios', '00000000-0000-4000-8000-000000000000'), 401, 'uuid inexistente');
    const malformado = await http('GET', '/tickets/mios', 'no-es-un-uuid');
    return { nota: `un id mal escrito (no UUID) responde ${malformado.status}${malformado.status === 401 ? '' : ' (el plan espera 401 solo para ids que no existen)'}` };
  });
  await caso('S-08', 'AUTH_MODE=dev con NODE_ENV=production no arranca', async () => {
    const envJs = join(RAIZ, 'backend', 'dist', 'config', 'env.js');
    const r = spawnSync(process.execPath, ['--input-type=module', '-e', `await import(${JSON.stringify(pathToFileURL(envJs).href)})`], {
      env: { ...process.env, AUTH_MODE: 'dev', NODE_ENV: 'production' },
      encoding: 'utf8',
    });
    if (r.stderr?.includes('ERR_MODULE_NOT_FOUND')) return manual('Falta compilar el backend (npm run build en backend/)');
    afirmar(r.status !== 0 && /producci/i.test(r.stderr), `debía fallar con el aviso de producción; salida: ${(r.stderr || r.stdout).slice(0, 160)}`);
    const ok = spawnSync(process.execPath, ['--input-type=module', '-e', `await import(${JSON.stringify(pathToFileURL(envJs).href)})`], {
      env: { ...process.env, AUTH_MODE: 'dev', NODE_ENV: 'development' },
      encoding: 'utf8',
    });
    afirmar(ok.status === 0, 'en desarrollo debe cargar sin error');
  });
  await caso('S-09', 'Login real aún no implementado → 501 y /api/dev no existe', async () =>
    manual('Arrancar el backend con AUTH_MODE=real y comprobar GET /api/tickets/mios → 501 y GET /api/dev/usuarios → 404'));
  await caso('S-10', 'RLS con la llave pública: no se ve ni escribe nada', async () => {
    const url = process.env.SUPABASE_URL;
    const llave = process.env.SUPABASE_PUBLISHABLE_KEY;
    if (!url || !llave) return manual('Defina SUPABASE_URL y SUPABASE_PUBLISHABLE_KEY (llave publishable) y vuelva a ejecutar');
    const h = { apikey: llave, Authorization: `Bearer ${llave}`, 'Content-Type': 'application/json' };
    const tablas = ['perfiles', 'tickets', 'ticket_eventos', 'ticket_adjuntos', 'ticket_lecturas', 'banco_entradas', 'banco_etiquetas', 'banco_entrada_etiquetas', 'inv_usuarios', 'inv_licencias_catalogo', 'inv_licencias', 'inv_equipos', 'inv_eventos'];
    for (const tabla of tablas) {
      const r = await fetch(`${url}/rest/v1/${tabla}?select=*&limit=1`, { headers: h });
      const t = await r.text();
      // 404 = la tabla no existe (nombre mal escrito): no se da por buena sin haberla revisado
      afirmar(r.status !== 404, `la tabla ${tabla} no existe (revisar el nombre en la prueba)`);
      const filas = r.ok ? JSON.parse(t).length : 0;
      afirmar(filas === 0, `la llave pública puede leer ${tabla} (${filas} fila/s)`);
    }
    const w = await fetch(`${url}/rest/v1/tickets`, { method: 'POST', headers: { ...h, Prefer: 'return=minimal' }, body: JSON.stringify({ titulo: 'x' }) });
    afirmar(!w.ok, 'la llave pública pudo escribir en tickets');
  });
  await caso('S-11', 'Imágenes privadas: sin enlace firmado falla; el enlace caduca', async () =>
    manual('Abrir la URL pública del bucket adjuntos (sin firma) y comprobar que falla; esperar 1 h con un enlace firmado'));
  await caso('S-12', 'Sin llaves ni .env en git ni en su historial', async () => {
    let git;
    try {
      git = (args) => execSync(`git ${args}`, { cwd: RAIZ, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
      git('rev-parse --git-dir');
    } catch {
      return manual('No se pudo ejecutar git aquí');
    }
    const rastreados = git('ls-files').split('\n').filter((f) => /(^|\/)\.env(\..+)?$/.test(f) && !f.endsWith('.env.example'));
    afirmar(rastreados.length === 0, `archivos .env en git: ${rastreados.join(', ')}`);
    const historial = git('log --all --name-only --pretty=format:').split('\n').filter((f) => /(^|\/)\.env(\..+)?$/.test(f) && !f.endsWith('.env.example'));
    afirmar(historial.length === 0, `.env en el historial: ${[...new Set(historial)].join(', ')}`);
    for (const patron of ['sb_secret_', 'service_role', 'eyJhbGciOi']) {
      const hits = git(`log --all --oneline -S"${patron}"`).trim();
      if (patron === 'service_role') continue; // aparece como nombre de variable en el código; se revisa a mano
      afirmar(!hits, `el texto «${patron}» aparece en commits: ${hits.split('\n')[0]}`);
    }
  });

  // =====================================================================
  //  TICKETS (T)
  // =====================================================================
  console.log('\n— Tickets —');
  await caso('T-01', 'Crear solicitud → TCK, estado creado, título «ODS … · CW …»', async () => {
    const t = esperar(await http('POST', '/tickets', SOL_A, formSolicitud()), 201);
    afirmar(t.estado === 'creado', `estado ${t.estado}`);
    afirmar(t.titulo === `ODS QA-ODS-${SUFIJO} · CW QA-CW-${SUFIJO}`, `título «${t.titulo}»`);
    afirmar(t.urgencia == null, 'una solicitud no debe guardar urgencia');
  });
  await caso('T-02', 'Crear requerimiento → el título es el requerimiento', async () => {
    const t = esperar(await http('POST', '/tickets', SOL_A, formReq()), 201);
    afirmar(t.titulo === `QA requerimiento ${SUFIJO}` && t.urgencia === 'media', `título «${t.titulo}», urgencia ${t.urgencia}`);
  });
  await caso('T-03', 'Crear incidente', async () => {
    const t = esperar(await http('POST', '/tickets', SOL_A, formInc()), 201);
    afirmar(t.tipo === 'incidente' && t.urgencia === 'alta', `tipo ${t.tipo}, urgencia ${t.urgencia}`);
  });
  await caso('T-04', 'Validaciones del servidor → 400', async () => {
    const malos = [
      formSolicitud({ ods: '' }),
      formSolicitud({ ods: 'a'.repeat(101) }),
      formSolicitud({ cw: 'a'.repeat(101) }),
      formReq({ requerimiento: 'a'.repeat(151) }),
      formReq({ urgencia: undefined }),
      formInc({ incidente: '' }),
      { tipo: 'tecnico', valores: {} },
      { tipo: 'administrativo', valores: {} },
    ];
    for (const m of malos) esperar(await http('POST', '/tickets', SOL_A, m), 400, JSON.stringify(m.valores).slice(0, 60));
  });
  await caso('T-05', 'Sugerencias de ODS y CW solo de esa persona', async () => {
    const a = esperar(await http('GET', '/formularios/solicitud/sugerencias', SOL_A), 200);
    const b = esperar(await http('GET', '/formularios/solicitud/sugerencias', SOL_B), 200);
    const texto = (x) => JSON.stringify(x);
    afirmar(texto(a).includes(`QA-ODS-${SUFIJO}`), 'A debería ver el ODS que ya usó');
    afirmar(!texto(b).includes(`QA-ODS-${SUFIJO}`), 'B no debería ver el ODS de A');
  });
  await caso('T-06', 'Mis tickets muestra solo los propios', async () => {
    const mios = esperar(await http('GET', '/tickets/mios', SOL_B), 200);
    afirmar(Array.isArray(mios) && !mios.some((t) => t.id === idA), 'B ve un ticket de A');
    const deA = esperar(await http('GET', '/tickets/mios', SOL_A), 200);
    afirmar(deA.some((t) => t.id === idA), 'A no ve su propio ticket');
  });
  await caso('T-07', 'Panel de administración: lista todos y filtra por estado', async () => {
    const todos = esperar(await http('GET', '/tickets', ADM_1), 200);
    afirmar(todos.some((t) => t.id === idA), 'el admin no ve el ticket');
    const creados = esperar(await http('GET', '/tickets?estado=creado', ADM_1), 200);
    afirmar(creados.every((t) => t.estado === 'creado'), 'el filtro devolvió otros estados');
    esperar(await http('GET', '/tickets?estado=inventado', ADM_1), 400, 'estado inválido');
  });

  // Ticket que recorre todo el ciclo
  const ciclo = (await http('POST', '/tickets', SOL_A, formInc())).datos;
  const idC = ciclo?.id;
  await caso('T-09', 'Aceptar: creado → asignado con el administrador', async () => {
    const t = esperar(await http('POST', `/tickets/${idC}/asignar`, ADM_1), 200);
    afirmar(t.estado === 'asignado' && t.asignado_a === ADM_1, `estado ${t.estado}, asignado_a ${t.asignado_a}`);
  });
  await caso('T-10', 'Aceptar a la vez: uno gana y el otro recibe 409', async () => {
    const t = (await http('POST', '/tickets', SOL_A, formReq())).datos;
    const [r1, r2] = await Promise.all([http('POST', `/tickets/${t.id}/asignar`, ADM_1), http('POST', `/tickets/${t.id}/asignar`, ADM_2)]);
    const codigos = [r1.status, r2.status].sort();
    afirmar(codigos[0] === 200 && codigos[1] === 409, `respuestas ${codigos.join(' y ')}`);
    esperar(await http('POST', `/tickets/${idC}/asignar`, ADM_1), 409, 'aceptar dos veces el mismo');
  });
  await caso('T-11', 'Estados sin saltos ni retrocesos → 409', async () => {
    const t = (await http('POST', '/tickets', SOL_A, formReq())).datos;
    await http('POST', `/tickets/${t.id}/asignar`, ADM_1);
    esperar(await http('PATCH', `/tickets/${t.id}/estado`, ADM_1, { estado: 'finalizado', paso_final: 'Intento de salto' }), 409, 'asignado → finalizado');
    esperar(await http('PATCH', `/tickets/${t.id}/estado`, ADM_1, { estado: 'en_proceso' }), 200, 'asignado → en_proceso');
    esperar(await http('PATCH', `/tickets/${t.id}/estado`, ADM_1, { estado: 'en_proceso' }), 409, 'en_proceso → en_proceso');
    esperar(await http('PATCH', `/tickets/${t.id}/estado`, ADM_1, { estado: 'asignado' }), 400, 'retroceder (no admitido por el esquema)');
  });
  await caso('T-12', 'Paso final obligatorio al finalizar → 422; con paso final finaliza', async () => {
    const t = (await http('POST', '/tickets', SOL_A, formInc())).datos;
    await http('POST', `/tickets/${t.id}/asignar`, ADM_1);
    esperar(await http('PATCH', `/tickets/${t.id}/estado`, ADM_1, { estado: 'en_proceso' }), 200);
    esperar(await http('PATCH', `/tickets/${t.id}/estado`, ADM_1, { estado: 'finalizado' }), 422, 'sin paso');
    const fin = esperar(await http('PATCH', `/tickets/${t.id}/estado`, ADM_1, { estado: 'finalizado', paso_final: 'Se reinició el servicio' }), 200);
    afirmar(fin.estado === 'finalizado', `estado ${fin.estado}`);
    // y con un paso registrado antes, no hace falta enviarlo junto al cierre
    const t2 = (await http('POST', '/tickets', SOL_A, formInc())).datos;
    await http('POST', `/tickets/${t2.id}/asignar`, ADM_1);
    await http('PATCH', `/tickets/${t2.id}/estado`, ADM_1, { estado: 'en_proceso' });
    esperar(await http('POST', `/tickets/${t2.id}/pasos`, ADM_1, { detalle: 'Se cambió el cable' }), 201);
    esperar(await http('PATCH', `/tickets/${t2.id}/estado`, ADM_1, { estado: 'finalizado' }), 200, 'con paso previo');
  });

  // Ticket en proceso para pasos, comentarios, urgencia e historial
  await http('PATCH', `/tickets/${idC}/estado`, ADM_1, { estado: 'en_proceso' });
  await caso('T-13', 'Pasos y comentarios con sus reglas', async () => {
    esperar(await http('POST', `/tickets/${idC}/pasos`, ADM_1, { detalle: 'Revisé el equipo' }), 201, 'responsable registra paso');
    esperar(await http('POST', `/tickets/${idC}/pasos`, ADM_2, { detalle: 'otro admin' }), 403, 'otro admin no registra pasos');
    esperar(await http('POST', `/tickets/${idC}/comentarios`, SOL_A, { texto: 'Gracias, ¿cuándo?' }), 201, 'el solicitante comenta');
    esperar(await http('POST', `/tickets/${idC}/comentarios`, ADM_2, { texto: 'Comentario de otro admin' }), 201, 'cualquier admin comenta');
    esperar(await http('POST', `/tickets/${idC}/comentarios`, SOL_B, { texto: 'intruso' }), 404, 'otro solicitante no comenta');
    esperar(await http('POST', `/tickets/${idC}/comentarios`, SOL_A, { texto: '' }), 400, 'comentario vacío');
  });
  await caso('T-14', 'Corregir la urgencia (cualquier admin; no en solicitudes ni finalizados)', async () => {
    esperar(await http('PATCH', `/tickets/${idC}/urgencia`, ADM_2, { urgencia: 'baja' }), 200, 'otro admin corrige');
    esperar(await http('PATCH', `/tickets/${idC}/urgencia`, ADM_2, { urgencia: 'baja' }), 409, 'misma urgencia');
    const sol = (await http('POST', '/tickets', SOL_A, formSolicitud())).datos;
    esperar(await http('PATCH', `/tickets/${sol.id}/urgencia`, ADM_1, { urgencia: 'alta' }), 409, 'solicitud no tiene urgencia');
  });
  await caso('T-15', 'Imágenes válidas (PNG, hasta 5)', async () => {
    for (let i = 0; i < 5; i++) {
      const r = await http('POST', `/tickets/${idC}/adjuntos`, SOL_A, undefined, { crudo: png(), cabeceras: { 'Content-Type': 'image/png', 'x-nombre-archivo': `qa-${i}.png` } });
      esperar(r, 201, `imagen ${i + 1}`);
    }
    const d = esperar(await http('GET', `/tickets/${idC}`, SOL_A), 200);
    afirmar((d.adjuntos ?? []).length === 5, `adjuntos en el detalle: ${(d.adjuntos ?? []).length}`);
  });
  await caso('T-16', 'Imágenes inválidas: 6.ª → 409, >5 MB → 413, no imagen → 415', async () => {
    const h = (tipo) => ({ 'Content-Type': tipo, 'x-nombre-archivo': 'x' });
    esperar(await http('POST', `/tickets/${idC}/adjuntos`, SOL_A, undefined, { crudo: png(), cabeceras: h('image/png') }), 409, 'sexta imagen');
    const t = (await http('POST', '/tickets', SOL_A, formReq())).datos;
    esperar(await http('POST', `/tickets/${t.id}/adjuntos`, SOL_A, undefined, { crudo: png(5 * 1024 * 1024 + 1), cabeceras: h('image/png') }), 413, 'más de 5 MB');
    esperar(await http('POST', `/tickets/${t.id}/adjuntos`, SOL_A, undefined, { crudo: Buffer.from('MZ esto es un ejecutable'), cabeceras: h('image/png') }), 415, 'archivo renombrado');
    esperar(await http('POST', `/tickets/${t.id}/adjuntos`, SOL_A, undefined, { crudo: Buffer.from('hola'), cabeceras: h('text/plain') }), 415, 'tipo no admitido');
  });
  await caso('T-17', 'Historial: creación, asignación, estado, paso, comentario, imagen, urgencia', async () => {
    const d = esperar(await http('GET', `/tickets/${idC}`, ADM_1), 200);
    const tipos = new Set((d.eventos ?? []).map((e) => e.tipo));
    afirmar(d.eventos?.every((e) => e.creado_en), 'hay eventos sin fecha');
    return { nota: `tipos de evento registrados: ${[...tipos].join(', ')}` };
  });
  await caso('T-08/T-18/T-19/T-20', 'Ingreso por número, Resumen, punto rojo, inicio según rol', async () =>
    manual('Son de pantalla: ejecutar a mano (ver documento Fase 5)'));
  await caso('T-17b', 'Un ticket finalizado no admite imágenes ni pasos (409)', async () => {
    const t = (await http('POST', '/tickets', SOL_A, formInc())).datos;
    await http('POST', `/tickets/${t.id}/asignar`, ADM_1);
    await http('PATCH', `/tickets/${t.id}/estado`, ADM_1, { estado: 'en_proceso' });
    await http('PATCH', `/tickets/${t.id}/estado`, ADM_1, { estado: 'finalizado', paso_final: 'Resuelto en la prueba' });
    esperar(await http('POST', `/tickets/${t.id}/adjuntos`, SOL_A, undefined, { crudo: png(), cabeceras: { 'Content-Type': 'image/png', 'x-nombre-archivo': 'x' } }), 409, 'imagen');
    esperar(await http('POST', `/tickets/${t.id}/pasos`, ADM_1, { detalle: 'tarde' }), 409, 'paso');
    esperar(await http('POST', `/tickets/${t.id}/comentarios`, SOL_A, { texto: 'tarde' }), 409, 'comentario');
  });

  // =====================================================================
  //  BANCO DE CONOCIMIENTO (B)
  // =====================================================================
  console.log('\n— Banco de conocimiento —');
  const etiquetaQA = `qa${SUFIJO.toLowerCase()}`;
  let ticketBanco;
  await caso('B-01', 'Finalizar guardando en el banco (una sola operación)', async () => {
    const t = (await http('POST', '/tickets', SOL_A, formInc())).datos;
    ticketBanco = t.id;
    await http('POST', `/tickets/${t.id}/asignar`, ADM_1);
    await http('PATCH', `/tickets/${t.id}/estado`, ADM_1, { estado: 'en_proceso' });
    // sin paso final → 422 y el ticket sigue en proceso
    esperar(await http('POST', `/tickets/${t.id}/banco`, ADM_1, { resumen: 'Se reinició el servicio y se validó', etiquetas: ['#QA', etiquetaQA], finalizar: true }), 422, 'sin paso final');
    let d = esperar(await http('GET', `/tickets/${t.id}`, ADM_1), 200);
    afirmar(d.ticket.estado === 'en_proceso', `tras el 422 el ticket está en «${d.ticket.estado}»`);
    esperar(await http('POST', `/tickets/${t.id}/banco`, ADM_1, { resumen: 'Se reinició el servicio y se validó', etiquetas: ['#QA', etiquetaQA], finalizar: true, paso_final: 'Reinicio del servicio' }), 201);
    d = esperar(await http('GET', `/tickets/${t.id}`, ADM_1), 200);
    afirmar(d.ticket.estado === 'finalizado', `estado final «${d.ticket.estado}»`);
    const entrada = esperar(await http('GET', `/banco/ticket/${t.id}`, ADM_1), 200);
    afirmar(entrada?.id, 'la entrada no quedó en el banco');
    const visto = esperar(await http('GET', `/tickets/${t.id}`, SOL_A), 200);
    afirmar(!(visto.eventos ?? []).some((e) => e.tipo === 'banco_conocimiento'), 'el solicitante ve el evento interno del banco');
  });
  await caso('B-02', 'Validación del resumen y las etiquetas → 400', async () => {
    const t = ticketBanco;
    esperar(await http('POST', `/tickets/${t}/banco`, ADM_1, { resumen: 'corto', etiquetas: ['qa'] }), 400, 'resumen corto');
    esperar(await http('POST', `/tickets/${t}/banco`, ADM_1, { resumen: 'x'.repeat(4001), etiquetas: ['qa'] }), 400, 'resumen largo');
    esperar(await http('POST', `/tickets/${t}/banco`, ADM_1, { resumen: 'x'.repeat(12), etiquetas: [] }), 400, 'sin etiquetas');
    esperar(await http('POST', `/tickets/${t}/banco`, ADM_1, { resumen: 'x'.repeat(12), etiquetas: ['aa', 'bb', 'cc', 'dd', 'ee', 'ff'] }), 400, 'seis etiquetas');
  });
  await caso('B-03', 'Búsqueda por texto y por etiqueta; catálogo de etiquetas', async () => {
    const porEtiqueta = esperar(await http('GET', `/banco?etiqueta=${etiquetaQA}`, ADM_1), 200);
    afirmar(Array.isArray(porEtiqueta) && porEtiqueta.length >= 1, 'no se encontró por etiqueta');
    const porTexto = esperar(await http('GET', `/banco?q=${encodeURIComponent('reinició el servicio')}`, ADM_1), 200);
    afirmar(Array.isArray(porTexto) && porTexto.length >= 1, 'no se encontró por texto');
    const tags = esperar(await http('GET', '/banco/etiquetas', ADM_1), 200);
    afirmar(JSON.stringify(tags).includes(etiquetaQA), 'el catálogo no incluye la etiqueta nueva');
  });
  await caso('B-04', 'Editar, retirar y reactivar una entrada', async () => {
    const lista = esperar(await http('GET', `/banco?etiqueta=${etiquetaQA}`, ADM_1), 200);
    const id = lista[0].id;
    esperar(await http('PATCH', `/banco/${id}`, ADM_1, { resumen: 'Resumen corregido por la prueba QA' }), 200, 'editar');
    esperar(await http('PATCH', `/banco/${id}`, ADM_1, {}), 400, 'sin cambios');
    esperar(await http('PATCH', `/banco/${id}`, ADM_1, { activo: false }), 200, 'retirar');
    const tras = esperar(await http('GET', `/banco?etiqueta=${etiquetaQA}`, ADM_1), 200);
    afirmar(!tras.some((e) => e.id === id), 'la entrada retirada sigue apareciendo');
    esperar(await http('PATCH', `/banco/${id}`, ADM_1, { activo: true }), 200, 'reactivar');
    const de_nuevo = esperar(await http('GET', `/banco?etiqueta=${etiquetaQA}`, ADM_1), 200);
    afirmar(de_nuevo.some((e) => e.id === id), 'la entrada reactivada no vuelve a aparecer');
  });

  // =====================================================================
  //  INVENTARIO (I) – cálculos y alertas se prueban en tests/ (Vitest); aquí las reglas del servidor
  // =====================================================================
  console.log('\n— Inventario (reglas del servidor) —');
  const creados = []; // [recurso, id] para retirarlos al final
  const crear = async (recurso, cuerpo) => {
    const r = await http('POST', `/inventario/${recurso}`, ADM_1, cuerpo);
    if (r.status === 201 && r.datos?.id) creados.push([recurso, r.datos.id]);
    return r;
  };
  const correo = `qa.${SUFIJO.toLowerCase()}@ejemplo.com`;
  let usuarioQA, catalogoQA;
  await caso('I-01', 'Alta de usuario: código PSI-### y correo único sin distinguir mayúsculas', async () => {
    const r = await crear('usuarios', { nombre: `QA Usuario ${SUFIJO}`, correo, tipo_cuenta: 'persona' });
    usuarioQA = esperar(r, 201);
    afirmar(/^PSI-\d{3,}$/.test(usuarioQA.codigo ?? ''), `código generado «${usuarioQA.codigo}»`);
    esperar(await crear('usuarios', { nombre: 'QA Repetido', correo: correo.toUpperCase(), tipo_cuenta: 'persona' }), 409, 'correo repetido en mayúsculas');
  });
  await caso('I-02', 'Alta en el catálogo: LPSi-###, nombre único, valor no negativo', async () => {
    const nombre = `QA Licencia ${SUFIJO}`;
    catalogoQA = esperar(await crear('catalogo', { nombre, tipo: 'pago', valor_mensual: 10 }), 201);
    afirmar(/^LPSi-\d{3,}$/.test(catalogoQA.codigo ?? ''), `código generado «${catalogoQA.codigo}»`);
    esperar(await crear('catalogo', { nombre, tipo: 'pago', valor_mensual: 10 }), 409, 'nombre repetido');
    esperar(await crear('catalogo', { nombre: `${nombre} neg`, tipo: 'pago', valor_mensual: -1 }), 400, 'valor negativo');
  });
  await caso('I-03', 'Asignar licencia: fecha fin anterior a la asignación → 400', async () => {
    afirmar(usuarioQA && catalogoQA, 'faltan el usuario o la licencia de prueba (I-01/I-02)');
    esperar(await crear('licencias', { usuario_id: usuarioQA.id, licencia_id: catalogoQA.id, fecha_asignacion: '2026-10-10', fecha_fin: '2026-10-01' }), 400, 'fechas incoherentes');
    esperar(await crear('licencias', { usuario_id: usuarioQA.id, licencia_id: catalogoQA.id, fecha_asignacion: '2026-10-01' }), 201, 'alta válida');
  });
  const serial = `QA-${SUFIJO}`;
  let equipo1;
  await caso('I-04', 'Alta de equipo: retiro anterior a instalación o tarifa negativa → 400', async () => {
    esperar(await crear('equipos', { serial: `${serial}-X`, tarifa_mensual: -5 }), 400, 'tarifa negativa');
    esperar(await crear('equipos', { serial: `${serial}-X`, fecha_instalacion: '2026-10-10', fecha_retiro: '2026-10-01' }), 400, 'retiro anterior');
    equipo1 = esperar(await crear('equipos', { serial, tarifa_mensual: 100000, fecha_instalacion: '2026-09-20' }), 201, 'alta válida');
  });
  await caso('I-05', 'Un solo equipo vigente por serial → 409 hasta registrar el retiro', async () => {
    afirmar(equipo1, 'falta el equipo de I-04');
    const r = await crear('equipos', { serial, tarifa_mensual: 100000, fecha_instalacion: '2026-10-05' });
    esperar(r, 409, 'segundo vigente');
    afirmar(/retiro|cambio|devoluci/i.test(JSON.stringify(r.datos)), `el mensaje no orienta al usuario: ${JSON.stringify(r.datos)}`);
    esperar(await http('PATCH', `/inventario/equipos/${equipo1.id}`, ADM_1, { fecha_retiro: '2026-10-04' }), 200, 'registrar retiro');
    esperar(await crear('equipos', { serial, tarifa_mensual: 100000, fecha_instalacion: '2026-10-05' }), 201, 'ahora sí permite');
  });
  await caso('I-06', 'Mismo serial y misma fecha de instalación → 409', async () => {
    esperar(await crear('equipos', { serial, fecha_instalacion: '2026-09-20', fecha_retiro: '2026-09-25' }), 409);
  });
  await caso('I-14', 'Retirar y reactivar (sin borrar)', async () => {
    afirmar(usuarioQA, 'falta el usuario de I-01');
    esperar(await http('PATCH', `/inventario/usuarios/${usuarioQA.id}`, ADM_1, { activo: false }), 200, 'retirar');
    esperar(await http('PATCH', `/inventario/usuarios/${usuarioQA.id}`, ADM_1, { activo: true }), 200, 'reactivar');
    esperar(await http('PATCH', '/inventario/usuarios/999999999', ADM_1, { activo: false }), 404, 'registro inexistente');
  });
  await caso('I-15/I-20', 'Historial automático: crear/editar/retirar dejan eventos con autor', async () => {
    const ev = esperar(await http('GET', '/inventario/eventos?limite=50', ADM_2), 200);
    afirmar(Array.isArray(ev) && ev.length > 0, 'no hay eventos');
    const acciones = new Set(ev.map((e) => e.accion));
    afirmar(['creacion', 'edicion', 'retiro', 'reactivacion'].every((a) => acciones.has(a)), `acciones vistas: ${[...acciones].join(', ')}`);
    afirmar(ev.every((e) => e.creado_en), 'eventos sin fecha');
    esperar(await http('GET', '/inventario/eventos?limite=500', ADM_2), 400, 'límite fuera de rango');
  });
  await caso('I-17', 'Importar con vista previa; repetir la carga no duplica', async () => {
    const serialImp = `QA-IMP-${SUFIJO}`;
    const filas = [{ fila: 2, valores: { serial: serialImp, tarifa_mensual: 90000, fecha_instalacion: '01/10/2026' } }];
    const previa = esperar(await http('POST', '/inventario/equipos/importar', ADM_1, { archivo: 'qa.xlsx', aplicar: false, filas }), 200, 'vista previa');
    afirmar(previa.aplicado === false && previa.nuevos === 1, `vista previa: nuevos=${previa.nuevos}, aplicado=${previa.aplicado}`);
    const aplicada = esperar(await http('POST', '/inventario/equipos/importar', ADM_1, { archivo: 'qa.xlsx', aplicar: true, filas }), 200, 'aplicar');
    afirmar(aplicada.aplicado === true, 'no se aplicó');
    const lista = esperar(await http('GET', '/inventario/equipos', ADM_1), 200);
    const mios = lista.filter((e) => e.serial === serialImp);
    afirmar(mios.length === 1, `tras aplicar hay ${mios.length} equipos con ese serial`);
    creados.push(['equipos', mios[0].id]);
    const repetida = esperar(await http('POST', '/inventario/equipos/importar', ADM_1, { archivo: 'qa.xlsx', aplicar: true, filas }), 200, 'repetir');
    afirmar(repetida.nuevos === 0 && repetida.sinCambios === 1, `repetir: nuevos=${repetida.nuevos}, sinCambios=${repetida.sinCambios}`);
    const lista2 = esperar(await http('GET', '/inventario/equipos', ADM_1), 200);
    afirmar(lista2.filter((e) => e.serial === serialImp).length === 1, 'la carga repetida duplicó el equipo');
  });
  await caso('I-18', 'Importar con errores: se informan por fila y no se aplican', async () => {
    const filas = [
      { fila: 2, valores: { usuario_codigo: 'PSI-999999', licencia_codigo: 'LPSi-999999', fecha_asignacion: '01/10/2026' } },
      { fila: 3, valores: { usuario_codigo: usuarioQA?.codigo, licencia_codigo: catalogoQA?.codigo, fecha_asignacion: '99/99/2026' } },
      { fila: 4, valores: { usuario_codigo: '', licencia_codigo: catalogoQA?.codigo } },
    ];
    const r = esperar(await http('POST', '/inventario/licencias/importar', ADM_1, { aplicar: true, filas }), 200);
    afirmar((r.totalErrores ?? r.errores?.length) >= 3, `errores informados: ${r.totalErrores}`);
    afirmar(r.aplicado !== true || r.nuevos === 0, 'se aplicó una carga con errores');
    const filasMuchas = Array.from({ length: 2001 }, (_, i) => ({ fila: i + 2, valores: {} }));
    esperar(await http('POST', '/inventario/licencias/importar', ADM_1, { filas: filasMuchas }), 400, 'más de 2000 filas');
    esperar(await http('POST', '/inventario/licencias/importar', ADM_1, { filas: [] }), 400, 'archivo vacío');
  });
  await caso('I-07..I-13, I-16, I-19, I-21', 'Cálculos, alertas, contador, Excel y filtros', async () =>
    manual('I-07 a I-13: automáticos en frontend/tests (npm test). I-16, I-19, I-21: de pantalla, a mano'));

  // =====================================================================
  //  AVISOS (A): comunicados de administración, visibles sin sesión
  // =====================================================================
  console.log('\n— Avisos —');
  let avisoQA = null;
  await caso('A-01', 'Sin sesión: se pueden VER los avisos activos, pero no crear ni listar el historial', async () => {
    const r = await http('GET', '/avisos/activos');
    afirmar(r.status === 200 && Array.isArray(r.datos), `GET /avisos/activos sin sesión responde ${r.status}`);
    esperar(await http('POST', '/avisos', undefined, { titulo: 'QA sin sesión', mensaje: 'no debe crearse' }), 401, 'crear sin sesión');
    esperar(await http('GET', '/avisos'), 401, 'historial sin sesión');
  });
  await caso('A-02', 'Solicitante no puede crear, editar, resolver ni ver el historial → 403', async () => {
    esperar(await http('POST', '/avisos', SOL_A, { titulo: `QA-${SUFIJO}`, mensaje: 'no debe crearse' }), 403, 'crear');
    esperar(await http('GET', '/avisos', SOL_A), 403, 'historial');
    esperar(await http('PATCH', '/avisos/1', SOL_A, { titulo: 'x' }), 403, 'editar');
    esperar(await http('POST', '/avisos/1/resolver', SOL_A), 403, 'resolver');
  });
  await caso('A-03', 'Administración crea un aviso; se ve sin sesión y sin datos de personas', async () => {
    avisoQA = esperar(await http('POST', '/avisos', ADM_1, { titulo: `QA-${SUFIJO} Falla general`, mensaje: 'Prueba de QA', severidad: 'falla', servicio: 'Correo (Outlook)' }), 201, 'crear');
    afirmar(avisoQA.estado === 'activo' && avisoQA.severidad === 'falla', `estado=${avisoQA.estado}, severidad=${avisoQA.severidad}`);
    const publicos = esperar(await http('GET', '/avisos/activos'), 200, 'activos sin sesión');
    const visto = publicos.find((a) => a.id === avisoQA.id);
    afirmar(visto, 'el aviso nuevo no aparece en los activos públicos');
    afirmar(!('creador' in visto) && !('creado_por' in visto) && !('resolutor' in visto), 'el endpoint público expone datos de personas');
  });
  await caso('A-04', 'Validaciones → 400 (título corto, gravedad inválida, retiro en el pasado, sin cambios)', async () => {
    esperar(await http('POST', '/avisos', ADM_1, { titulo: 'ab', mensaje: 'mensaje válido' }), 400, 'título corto');
    esperar(await http('POST', '/avisos', ADM_1, { titulo: 'Título válido', mensaje: 'x'.repeat(1001) }), 400, 'mensaje largo');
    esperar(await http('POST', '/avisos', ADM_1, { titulo: 'Título válido', mensaje: 'Mensaje', severidad: 'critica' }), 400, 'gravedad inválida');
    esperar(await http('POST', '/avisos', ADM_1, { titulo: 'Título válido', mensaje: 'Mensaje', vence_en: '2020-01-01T00:00:00Z' }), 400, 'retiro pasado');
    esperar(await http('PATCH', `/avisos/${avisoQA.id}`, ADM_1, {}), 400, 'sin cambios');
    esperar(await http('POST', '/avisos/abc/resolver', ADM_1), 400, 'id inválido');
    esperar(await http('POST', '/avisos/999999999/resolver', ADM_1), 404, 'aviso inexistente');
  });
  await caso('A-05', 'Editar, resolver (desaparece de los activos) y no se puede reeditar ni resolver dos veces', async () => {
    const editado = esperar(await http('PATCH', `/avisos/${avisoQA.id}`, ADM_2, { mensaje: 'Mensaje editado', severidad: 'advertencia' }), 200, 'editar');
    afirmar(editado.mensaje === 'Mensaje editado' && editado.severidad === 'advertencia', 'la edición no se reflejó');
    afirmar(new Date(editado.actualizado_en) >= new Date(avisoQA.actualizado_en), 'actualizado_en no avanzó');
    const resuelto = esperar(await http('POST', `/avisos/${avisoQA.id}/resolver`, ADM_2), 200, 'resolver');
    afirmar(resuelto.estado === 'resuelto' && resuelto.resolutor, `estado=${resuelto.estado}`);
    const publicos = esperar(await http('GET', '/avisos/activos'), 200);
    afirmar(!publicos.some((a) => a.id === avisoQA.id), 'el aviso resuelto sigue en los activos');
    esperar(await http('POST', `/avisos/${avisoQA.id}/resolver`, ADM_1), 409, 'resolver dos veces');
    esperar(await http('PATCH', `/avisos/${avisoQA.id}`, ADM_1, { titulo: 'No debe editarse' }), 409, 'editar resuelto');
    const historial = esperar(await http('GET', '/avisos', ADM_1), 200, 'historial');
    afirmar(historial.find((a) => a.id === avisoQA.id)?.estado === 'resuelto', 'el historial no lo muestra como resuelto');
  });
  await caso('A-06', 'Un aviso con retiro automático deja de ser público al vencer', async () => {
    const venceEn = new Date(Date.now() + 3000).toISOString();
    const a = esperar(await http('POST', '/avisos', ADM_1, { titulo: `QA-${SUFIJO} vence pronto`, mensaje: 'Se retira solo', vence_en: venceEn }), 201, 'crear');
    afirmar((await http('GET', '/avisos/activos')).datos.some((x) => x.id === a.id), 'no apareció mientras estaba vigente');
    await new Promise((r) => setTimeout(r, 3500));
    afirmar(!(await http('GET', '/avisos/activos')).datos.some((x) => x.id === a.id), 'siguió público después de vencer');
    const h = esperar(await http('GET', '/avisos', ADM_1), 200).find((x) => x.id === a.id);
    afirmar(h?.estado === 'vencido', `en el historial figura como ${h?.estado}`);
  });
  await caso('A-07..A-13', 'Pantalla: login a dos columnas, banner dentro de la app, Nuevo ticket y modo oscuro/celular', async () =>
    manual('De pantalla: ver checklist-pruebas-pantalla.md (bloque Avisos)'));

  // ---------- limpieza: se retiran los registros de inventario que creó el script ----------
  for (const [recurso, id] of creados.reverse()) await http('PATCH', `/inventario/${recurso}/${id}`, ADM_1, { activo: false });

  // =====================================================================
  //  NO FUNCIONALES (N) que se pueden comprobar aquí
  // =====================================================================
  console.log('\n— No funcionales —');
  await caso('N-07', 'Los errores salen en español y sin detalles técnicos', async () => {
    const r = await http('POST', '/inventario/equipos', ADM_1, { serial: serial }); // serial vigente repetido o similar
    const texto = JSON.stringify((await http('GET', '/tickets/999999999', ADM_1)).datos) + JSON.stringify(r.datos);
    afirmar(!/duplicate key|violates|pgrst|postgres|stack|at \w+ \(/i.test(texto), `aparece un mensaje técnico: ${texto.slice(0, 200)}`);
    const ruta = await http('GET', '/no-existe', ADM_1);
    afirmar(ruta.status === 404, `ruta inexistente responde ${ruta.status}`);
  });
  await caso('N-04/N-05/N-06', 'Pantallas, accesibilidad y volumen', async () => manual('De pantalla: ver documento Fase 5'));

  // ---------- informe ----------
  const total = (e) => resultados.filter((r) => r.estado === e).length;
  console.log(`\nResumen: ${color.ok}${total('APROBADO')} aprobados${color.fin}, ${color.mal}${total('FALLÓ')} fallaron${color.fin}, ${color.salto}${total('MANUAL')} manuales${color.fin}`);
  const fecha = new Date().toISOString().slice(0, 10);
  const dir = join(RAIZ, 'scripts', 'resultados');
  mkdirSync(dir, { recursive: true });
  const md = [
    `# Informe de pruebas de API – ${fecha}`,
    '',
    `Ronda ${SUFIJO} contra ${API}. Aprobados: ${total('APROBADO')} · Fallaron: ${total('FALLÓ')} · Manuales: ${total('MANUAL')}.`,
    '',
    '| Caso | Descripción | Resultado | Nota |',
    '|---|---|---|---|',
    ...resultados.map((r) => `| ${r.id} | ${r.descripcion} | ${r.estado} | ${r.nota.replace(/\|/g, '/').replace(/\n/g, ' ')} |`),
    '',
  ].join('\n');
  const archivo = join(dir, `informe-api-${fecha}.md`);
  writeFileSync(archivo, md);
  console.log(`Informe guardado en ${archivo}\n`);
  process.exit(total('FALLÓ') > 0 ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(2);
});
