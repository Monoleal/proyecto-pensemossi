# Informe de pruebas de API – 2026-11-11

Ronda MWC9ZJSM contra http://localhost:3001/api. Aprobados: 42 · Fallaron: 0 · Manuales: 5.

| Caso | Descripción | Resultado | Nota |
|---|---|---|---|
| S-01 | Solicitante pide todos los tickets → 403 | APROBADO |  |
| S-02 | Solicitante B abre un ticket de A → 404 (sin revelar que existe) | APROBADO |  |
| S-03 | Solicitante usa el Inventario → 403 en todo | APROBADO |  |
| S-04 | Solicitante usa el Banco → 403 | APROBADO |  |
| S-05 | Solicitante intenta acciones de administración → 403 | APROBADO |  |
| S-06 | Administrador que no aceptó el ticket no puede modificarlo → 403 | APROBADO |  |
| S-07 | Sin identificar → 401; id inexistente → 401 | APROBADO | un id mal escrito (no UUID) responde 400 (el plan espera 401 solo para ids que no existen) |
| S-08 | AUTH_MODE=dev con NODE_ENV=production no arranca | APROBADO |  |
| S-09 | Login real aún no implementado → 501 y /api/dev no existe | MANUAL | Arrancar el backend con AUTH_MODE=real y comprobar GET /api/tickets/mios → 501 y GET /api/dev/usuarios → 404 |
| S-10 | RLS con la llave pública: no se ve ni escribe nada | APROBADO |  |
| S-11 | Imágenes privadas: sin enlace firmado falla; el enlace caduca | MANUAL | Abrir la URL pública del bucket adjuntos (sin firma) y comprobar que falla; esperar 1 h con un enlace firmado |
| S-12 | Sin llaves ni .env en git ni en su historial | APROBADO |  |
| T-01 | Crear solicitud → TCK, estado creado, título «ODS … · CW …» | APROBADO |  |
| T-02 | Crear requerimiento → el título es el requerimiento | APROBADO |  |
| T-03 | Crear incidente | APROBADO |  |
| T-04 | Validaciones del servidor → 400 | APROBADO |  |
| T-05 | Sugerencias de ODS y CW solo de esa persona | APROBADO |  |
| T-06 | Mis tickets muestra solo los propios | APROBADO |  |
| T-07 | Panel de administración: lista todos y filtra por estado | APROBADO |  |
| T-09 | Aceptar: creado → asignado con el administrador | APROBADO |  |
| T-10 | Aceptar a la vez: uno gana y el otro recibe 409 | APROBADO |  |
| T-11 | Estados sin saltos ni retrocesos → 409 | APROBADO |  |
| T-12 | Paso final obligatorio al finalizar → 422; con paso final finaliza | APROBADO |  |
| T-13 | Pasos y comentarios con sus reglas | APROBADO |  |
| T-14 | Corregir la urgencia (cualquier admin; no en solicitudes ni finalizados) | APROBADO |  |
| T-15 | Imágenes válidas (PNG, hasta 5) | APROBADO |  |
| T-16 | Imágenes inválidas: 6.ª → 409, >5 MB → 413, no imagen → 415 | APROBADO |  |
| T-17 | Historial: creación, asignación, estado, paso, comentario, imagen, urgencia | APROBADO | tipos de evento registrados: creacion, asignacion, cambio_estado, paso, comentario, cambio_urgencia, adjunto |
| T-08/T-18/T-19/T-20 | Ingreso por número, Resumen, punto rojo, inicio según rol | MANUAL | Son de pantalla: ejecutar a mano (ver documento Fase 5) |
| T-17b | Un ticket finalizado no admite imágenes ni pasos (409) | APROBADO |  |
| B-01 | Finalizar guardando en el banco (una sola operación) | APROBADO |  |
| B-02 | Validación del resumen y las etiquetas → 400 | APROBADO |  |
| B-03 | Búsqueda por texto y por etiqueta; catálogo de etiquetas | APROBADO |  |
| B-04 | Editar, retirar y reactivar una entrada | APROBADO |  |
| I-01 | Alta de usuario: código PSI-### y correo único sin distinguir mayúsculas | APROBADO |  |
| I-02 | Alta en el catálogo: LPSi-###, nombre único, valor no negativo | APROBADO |  |
| I-03 | Asignar licencia: fecha fin anterior a la asignación → 400 | APROBADO |  |
| I-04 | Alta de equipo: retiro anterior a instalación o tarifa negativa → 400 | APROBADO |  |
| I-05 | Un solo equipo vigente por serial → 409 hasta registrar el retiro | APROBADO |  |
| I-06 | Mismo serial y misma fecha de instalación → 409 | APROBADO |  |
| I-14 | Retirar y reactivar (sin borrar) | APROBADO |  |
| I-15/I-20 | Historial automático: crear/editar/retirar dejan eventos con autor | APROBADO |  |
| I-17 | Importar con vista previa; repetir la carga no duplica | APROBADO |  |
| I-18 | Importar con errores: se informan por fila y no se aplican | APROBADO |  |
| I-07..I-13, I-16, I-19, I-21 | Cálculos, alertas, contador, Excel y filtros | MANUAL | I-07 a I-13: automáticos en frontend/tests (npm test). I-16, I-19, I-21: de pantalla, a mano |
| N-07 | Los errores salen en español y sin detalles técnicos | APROBADO |  |
| N-04/N-05/N-06 | Pantallas, accesibilidad y volumen | MANUAL | De pantalla: ver documento Fase 5 |
