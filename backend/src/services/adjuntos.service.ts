import { randomUUID } from 'node:crypto';
import { db } from '../config/supabase.js';
import type { Adjunto, UsuarioActual } from '../types/ticket.js';
import { AppError } from '../utils/errores.js';
import { detectarImagen, EXTENSION } from '../utils/imagen.js';
import { obtenerTicketPara, registrarEvento } from './tickets.service.js';

const BUCKET = 'adjuntos';
const MAX_POR_TICKET = 5;
const VIGENCIA_ENLACE_SEG = 60 * 60; // los enlaces firmados duran 1 hora

export async function subirAdjunto(
  usuario: UsuarioActual,
  ticketId: number,
  archivo: Buffer,
  nombreOriginal: string
): Promise<Adjunto> {
  // Solo quien puede ver el ticket (su solicitante o administración) puede adjuntar
  const ticket = await obtenerTicketPara(usuario, ticketId);
  if (ticket.estado === 'finalizado') {
    throw new AppError(409, 'No se pueden agregar imágenes a un ticket finalizado');
  }

  const tipo = detectarImagen(archivo);
  if (!tipo) throw new AppError(415, 'Solo se permiten imágenes PNG, JPG, WEBP o GIF');

  const { count, error: errorConteo } = await db()
    .from('ticket_adjuntos')
    .select('id', { count: 'exact', head: true })
    .eq('ticket_id', ticketId);
  if (errorConteo) throw new AppError(500, errorConteo.message);
  if ((count ?? 0) >= MAX_POR_TICKET) {
    throw new AppError(409, `Máximo ${MAX_POR_TICKET} imágenes por ticket`);
  }

  // El nombre en Storage lo generamos nosotros (el del usuario nunca se usa como ruta)
  const ruta = `${ticketId}/${randomUUID()}.${EXTENSION[tipo]}`;
  const { error: errorSubida } = await db().storage.from(BUCKET).upload(ruta, archivo, {
    contentType: tipo,
  });
  if (errorSubida) throw new AppError(500, `No se pudo guardar la imagen: ${errorSubida.message}`);

  const { data, error } = await db()
    .from('ticket_adjuntos')
    .insert({
      ticket_id: ticketId,
      subido_por: usuario.id,
      ruta,
      nombre_original: nombreOriginal,
      tipo_mime: tipo,
      tamano_bytes: archivo.length,
    })
    .select()
    .single<Omit<Adjunto, 'url'>>();
  if (error) {
    await db().storage.from(BUCKET).remove([ruta]); // no dejamos archivos huérfanos
    throw new AppError(500, error.message);
  }

  await registrarEvento(ticketId, usuario.id, 'adjunto', `Imagen adjuntada: ${nombreOriginal}`);
  return { ...data, url: null };
}

// Lista los adjuntos de un ticket con enlaces firmados temporales
// (el bucket es privado: sin el enlace firmado la imagen no se puede ver).
export async function listarAdjuntos(ticketId: number): Promise<Adjunto[]> {
  const { data, error } = await db()
    .from('ticket_adjuntos')
    .select('*')
    .eq('ticket_id', ticketId)
    .order('creado_en', { ascending: true })
    .returns<Omit<Adjunto, 'url'>[]>();
  if (error) throw new AppError(500, error.message);
  if (data.length === 0) return [];

  const { data: firmadas, error: errorFirma } = await db()
    .storage.from(BUCKET)
    .createSignedUrls(
      data.map((a) => a.ruta),
      VIGENCIA_ENLACE_SEG
    );
  if (errorFirma) throw new AppError(500, errorFirma.message);

  return data.map((a) => ({
    ...a,
    url: firmadas.find((f) => f.path === a.ruta)?.signedUrl ?? null,
  }));
}
