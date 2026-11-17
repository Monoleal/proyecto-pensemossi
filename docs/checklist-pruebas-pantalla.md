# Lista de pruebas de pantalla – Fase 5 (2026-11-11)

Entorno: backend con `AUTH_MODE=dev` y Supabase de **desarrollo**; frontend con `npm run dev` (http://localhost:5173). Necesita 2 solicitantes (A y B) y 2 administradores (ADM1 y ADM2). Para trabajar con dos personas a la vez use dos navegadores distintos (por ejemplo Chrome y Edge), porque el usuario elegido se guarda en el navegador.

Anote en cada caso: **OK**, **FALLA** (con una frase de qué pasó) o **N/A**.

## Bloque 1 · Tickets

| ID | Pasos | Esperado | Resultado |
|---|---|---|---|
| T-20 | Entre como ADM1; salga; entre como solicitante A | ADM1 aterriza en el **Panel**; A aterriza en **Mis tickets** | |
| T-08 | Como ADM1, en el Panel escriba un número de ticket existente (formato TCK-0001) y confirme | Abre el detalle de ese ticket. Con un número que no existe, un aviso claro y no se rompe la pantalla | |
| T-19a | Como A cree un ticket. Como ADM1 acéptelo (Navegador 2). Vuelva al navegador de A y recargue | A ve el **punto rojo** (novedad) en el menú/tarjeta del ticket | |
| T-19b | Como A abra ese ticket | El punto rojo se quita | |
| T-19c | Recargue la página (F5) | El punto rojo **no reaparece** | |
| T-19d | Como ADM1 (el que movió el ticket) mire sus propias acciones | Sus movimientos propios **no** le generan punto rojo | |
| T-19e | Como ADM1 avance el ticket a «En proceso» y registre un paso; entre como A | A vuelve a ver punto rojo; al abrir el ticket aparece el botón flotante para saltar al cambio | |
| T-18 | Como ADM1 abra **Resumen** y elija el mes actual; compare con el Panel | Los números (creados, finalizados, abiertos al cierre, tiempo promedio, desgloses) coinciden con los tickets de ese mes. Recuerde que los tickets «QA» de la prueba de API cuentan. Cambie a un mes sin tickets: ceros, sin errores | |

## Bloque 2 · Inventario

| ID | Pasos | Esperado | Resultado |
|---|---|---|---|
| I-16 | Como ADM1 cree o edite un registro de Hardware. Entre como ADM2 | ADM2 ve un **contador de cambios sin ver** en Historial; ADM1 no cuenta los suyos. Al abrir el Historial, el contador vuelve a 0 | |
| I-19 | En Hardware use **Exportar a Excel** y abra el archivo. Luego **Importar** ese mismo archivo | El Excel trae columnas calculadas (estado, meses, pagado) y fechas dd/mm/aaaa. Al volver a cargarlo, la vista previa muestra **0 nuevos y 0 modificados** (todo «sin cambios») | |
| I-21 | En Hardware busque por serial, por usuario y por código; filtre por estado; active «ver retirados». Copie la dirección (URL), abra una pestaña nueva con ella | Búsqueda y filtros se **conservan en la dirección** y se restauran al abrirla | |
| I-17b | Importe el Excel de ejemplo de la carpeta `inventario_propuesta` (Hardware y Software) | Vista previa con nuevos/modificados/sin cambios/errores coherentes; no se aplica hasta confirmar; al repetir la carga no duplica | |

## Bloque 3 · No funcionales

| ID | Pasos | Esperado | Resultado |
|---|---|---|---|
| N-03 | Recorrido completo: A crea ticket con imagen (pegue un pantallazo con Ctrl+V); ADM1 acepta, registra un paso y **finaliza guardando en el banco** (resumen + #etiquetas); revise Resumen, Banco e Inventario (incluida importación) y los puntos rojos | Todo funciona sin errores en pantalla ni en la terminal del backend | |
| N-04 | Repita un recorrido corto (Mis tickets, nuevo ticket, Panel, Inventario) en **Chrome y Edge**, ancho de escritorio y de celular (F12 → modo dispositivo), claro y oscuro | Sin desbordes, textos cortados ni elementos superpuestos | |
| N-05 | Con el **teclado** (Tab/Enter/Espacio) recorra las tarjetas de alerta del Inventario y los botones principales. En Windows active «Reducir animaciones» (Configuración → Accesibilidad → Efectos visuales) y recargue | Todo se alcanza y activa con teclado, con foco visible; con menos movimiento no hay desplazamientos animados | |
| N-06 | Cargue más de 1 000 filas de hardware ficticias (puede importar un Excel grande) y abra Hardware | Se traen todas (por páginas) y la pantalla carga en **menos de 3 segundos**. Anote el tiempo | |

## Bloque 4 · Avisos (v1.0)

| ID | Pasos | Esperado | Resultado |
|---|---|---|---|
| A-07 | Con ADM1, en **Avisos** publique uno de gravedad *Falla* (servicio «Correo (Outlook)»). Mientras escribe, mire «Así lo verán los usuarios». Cierre sesión | La vista previa cambia al escribir. En el login el contenido se desplaza a la **izquierda** y aparece a la derecha el panel «Avisos» con la tarjeta (icono, texto «Falla» y color rojo) |
| A-08 | Resuelva todos los avisos activos y vuelva al login | **No aparece nada** del panel y el login queda centrado como antes (sin avisos no se ve ni el contenedor) | |
| A-09 | Con un aviso activo, entre como solicitante. Revise Mis tickets, Crear ticket y el detalle de un ticket | Banner con el aviso arriba de cada página (en **Crear ticket** aparece con el título «Avisos activos» y la nota). Con «×» se oculta y **no vuelve al recargar**. Si ADM edita el aviso, **vuelve a aparecer** | |
| A-10 | Con el login abierto en una pestaña, publique un aviso desde otra sesión | En menos de **1 minuto** aparece en el login sin recargar. Al resolverlo, desaparece igual | |
| A-11 | Revise el login con avisos en **celular** (F12), **modo oscuro** y con 4 o más avisos | En celular los avisos quedan **arriba** del logo. En oscuro se leen bien (incluida «Advertencia»). Nada se corta ni se superpone | |
| A-12 | Como solicitante, escriba en la barra de direcciones `/avisos` | Lo redirige a Mis tickets (y el menú no muestra «Avisos») | |
| A-13 | Publique un aviso con `<b>hola</b>` en el mensaje | Se ve como **texto literal**, no como HTML | |

## Pendientes de seguridad (de la tanda anterior)

| ID | Esperado | Resultado |
|---|---|---|
| S-09 | Con `AUTH_MODE=real`: `/api/tickets/mios` → **501** y `/api/dev/usuarios` → **404**. Después devuelva `AUTH_MODE=dev` | |
| S-11a | Dirección pública del bucket `adjuntos` (sin firma) **falla** | |
| S-11b | El token del enlace firmado dura **60 minutos** | |

## Defectos encontrados
Anote aquí cualquier FALLA con: caso, qué hizo, qué esperaba, qué pasó (y captura si puede).
