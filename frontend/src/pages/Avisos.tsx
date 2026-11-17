import { useCallback, useEffect, useState } from 'react';
import { crearAviso, editarAviso, listarAvisos, resolverAviso } from '../api/avisos';
import { ErrorApi } from '../api/cliente';
import DialogoConfirmacion from '../components/DialogoConfirmacion';
import GrupoOpciones from '../components/GrupoOpciones';
import TarjetaAviso from '../components/TarjetaAviso';
import { useNotificaciones } from '../context/NotificacionesContext';
import type { AvisoAdmin, SeveridadAviso } from '../types/aviso';
import { aInputLocal, deInputLocal, ETIQUETA_SEVERIDAD } from '../utils/avisos';
import { formatoFecha, mensajeDe, nombreDe } from '../utils/formato';

const SERVICIOS = ['Correo (Outlook)', 'Teams', 'VPN', 'Internet y red', 'SharePoint / OneDrive', 'Equipos de cómputo'];
const OPCIONES_SEVERIDAD = (Object.keys(ETIQUETA_SEVERIDAD) as SeveridadAviso[]).map((v) => ({ valor: v, etiqueta: ETIQUETA_SEVERIDAD[v] }));

interface Formulario {
  titulo: string;
  mensaje: string;
  severidad: SeveridadAviso;
  servicio: string;
  venceEn: string; // formato de <input type="datetime-local">
}
const VACIO: Formulario = { titulo: '', mensaje: '', severidad: 'info', servicio: '', venceEn: '' };

// Si el servidor devuelve errores por campo, los mostramos todos
const textoError = (e: unknown): string =>
  e instanceof ErrorApi && e.detalles.length > 0 ? e.detalles.map((d) => d.mensaje).join(' · ') : mensajeDe(e);

// Administración de avisos: crear, editar y resolver. Lo que se publica aquí lo ve cualquier persona,
// también en la pantalla de inicio de sesión.
export default function Avisos() {
  const { notificar } = useNotificaciones();
  const [lista, setLista] = useState<AvisoAdmin[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [form, setForm] = useState<Formulario>(VACIO);
  const [editando, setEditando] = useState<AvisoAdmin | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [aResolver, setAResolver] = useState<AvisoAdmin | null>(null);
  const [resolviendo, setResolviendo] = useState(false);

  const cargar = useCallback(() => {
    listarAvisos()
      .then((d) => {
        setLista(d);
        setError('');
      })
      .catch((e) => setError(mensajeDe(e)))
      .finally(() => setCargando(false));
  }, []);
  useEffect(cargar, [cargar]);

  const activos = lista.filter((a) => a.estado === 'activo');
  const historial = lista.filter((a) => a.estado !== 'activo');
  const cambiar = <K extends keyof Formulario>(k: K, v: Formulario[K]) => setForm((f) => ({ ...f, [k]: v }));
  const valido = form.titulo.trim().length >= 3 && form.mensaje.trim().length >= 3;

  function empezarEdicion(a: AvisoAdmin) {
    setEditando(a);
    setForm({ titulo: a.titulo, mensaje: a.mensaje, severidad: a.severidad, servicio: a.servicio ?? '', venceEn: aInputLocal(a.vence_en) });
    setError('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function cancelar() {
    setEditando(null);
    setForm(VACIO);
    setError('');
  }

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    if (!valido || guardando) return;
    setGuardando(true);
    setError('');
    const datos = {
      titulo: form.titulo,
      mensaje: form.mensaje,
      severidad: form.severidad,
      servicio: form.servicio.trim() || null,
      vence_en: deInputLocal(form.venceEn),
    };
    try {
      if (editando) {
        await editarAviso(editando.id, datos);
        notificar('Aviso actualizado');
      } else {
        await crearAviso(datos);
        notificar('Aviso publicado: ya lo ven los usuarios');
      }
      cancelar();
      cargar();
    } catch (err) {
      setError(textoError(err));
    } finally {
      setGuardando(false);
    }
  }

  async function confirmarResolver() {
    if (!aResolver) return;
    setResolviendo(true);
    try {
      await resolverAviso(aResolver.id);
      notificar('Aviso resuelto: ya no se muestra');
      if (editando?.id === aResolver.id) cancelar();
      setAResolver(null);
      cargar();
    } catch (err) {
      setError(textoError(err));
      setAResolver(null);
    } finally {
      setResolviendo(false);
    }
  }

  return (
    <section>
      <h1>Avisos a los usuarios</h1>
      <p className="aviso">Publica un aviso cuando haya una falla general (Outlook, Teams, VPN…) para que los usuarios lo vean antes de crear un ticket.</p>
      <p className="advertencia">
        Los avisos activos los ve <strong>cualquier persona que abra la plataforma, incluso sin iniciar sesión</strong>. No escribas datos internos ni sensibles.
      </p>

      <form className="aviso-form" onSubmit={guardar} noValidate>
        <h2>{editando ? 'Editar aviso' : 'Nuevo aviso'}</h2>
        <div className="campo">
          <label htmlFor="aviso-titulo">Título</label>
          <input id="aviso-titulo" value={form.titulo} maxLength={120} onChange={(e) => cambiar('titulo', e.target.value)} placeholder="Ej.: Falla general en Outlook" />
        </div>
        <div className="campo">
          <label htmlFor="aviso-mensaje">Mensaje</label>
          <textarea id="aviso-mensaje" value={form.mensaje} maxLength={1000} onChange={(e) => cambiar('mensaje', e.target.value)} placeholder="Qué pasa, desde cuándo y qué deben hacer los usuarios." />
          <span className="aviso-form__contador">{form.mensaje.length}/1000</span>
        </div>
        <GrupoOpciones etiqueta="Gravedad" valor={form.severidad} opciones={OPCIONES_SEVERIDAD} onCambio={(v) => cambiar('severidad', v as SeveridadAviso)} />
        <div className="aviso-form__fila">
          <div className="campo">
            <label htmlFor="aviso-servicio">Servicio afectado (opcional)</label>
            <input id="aviso-servicio" list="servicios-aviso" value={form.servicio} maxLength={60} onChange={(e) => cambiar('servicio', e.target.value)} />
            <datalist id="servicios-aviso">
              {SERVICIOS.map((s) => (
                <option key={s} value={s} />
              ))}
            </datalist>
          </div>
          <div className="campo">
            <label htmlFor="aviso-vence">Retirar automáticamente el (opcional)</label>
            <input id="aviso-vence" type="datetime-local" value={form.venceEn} onChange={(e) => cambiar('venceEn', e.target.value)} />
          </div>
        </div>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="aviso-form__botones">
          <button type="submit" disabled={!valido || guardando}>
            {guardando ? 'Guardando...' : editando ? 'Guardar cambios' : 'Publicar aviso'}
          </button>
          {editando && (
            <button type="button" className="btn-secundario" onClick={cancelar} disabled={guardando}>
              Cancelar edición
            </button>
          )}
        </div>
      </form>

      <div className="aviso-vista">
        <span className="aviso-vista__etiqueta">Así lo verán los usuarios:</span>
        <TarjetaAviso
          aviso={{
            titulo: form.titulo.trim() || 'Título del aviso',
            mensaje: form.mensaje.trim() || 'Aquí aparecerá el mensaje.',
            severidad: form.severidad,
            servicio: form.servicio.trim() || null,
          }}
        />
      </div>

      <h2>Avisos activos</h2>
      {cargando ? (
        <p className="estado">Cargando...</p>
      ) : activos.length === 0 ? (
        <p className="estado">No hay avisos activos. Los usuarios no ven ningún aviso.</p>
      ) : (
        <ul className="aviso-lista">
          {activos.map((a) => (
            <li key={a.id}>
              <TarjetaAviso aviso={a} />
              <small className="aviso">
                Publicado por {nombreDe(a.creador)} · {formatoFecha(a.creado_en)}
                {a.vence_en ? ` · se retira solo el ${formatoFecha(a.vence_en)}` : ''}
              </small>
              <div className="aviso-admin__acciones">
                <button type="button" className="btn-secundario" onClick={() => empezarEdicion(a)}>
                  Editar
                </button>
                <button type="button" onClick={() => setAResolver(a)}>
                  Resolver
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {historial.length > 0 && (
        <details className="aviso-historial">
          <summary>Historial ({historial.length})</summary>
          <ul className="aviso-lista">
            {historial.map((a) => (
              <li key={a.id}>
                <TarjetaAviso aviso={a} />
                <small className="aviso-historial__estado">
                  {a.estado === 'resuelto' && a.resuelto_en
                    ? `Resuelto por ${nombreDe(a.resolutor)} · ${formatoFecha(a.resuelto_en)}`
                    : `Se retiró automáticamente${a.vence_en ? ` el ${formatoFecha(a.vence_en)}` : ''}`}
                  {' · publicado por '}
                  {nombreDe(a.creador)}
                </small>
              </li>
            ))}
          </ul>
        </details>
      )}

      <DialogoConfirmacion
        abierto={aResolver !== null}
        titulo="Resolver aviso"
        mensaje={`«${aResolver?.titulo ?? ''}» dejará de mostrarse a los usuarios y quedará en el historial.`}
        textoConfirmar="Resolver"
        ocupado={resolviendo}
        onConfirmar={confirmarResolver}
        onCancelar={() => setAResolver(null)}
      />
    </section>
  );
}
