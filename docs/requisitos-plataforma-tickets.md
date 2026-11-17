# Plataforma PSI (tickets + inventario) – Documento de requisitos (v0.5)

Fecha: 2026-11-17 · Estado: en desarrollo; primera ronda de pruebas (Fase 5) ejecutada. Esta versión (v0.5) incorpora el módulo de **Avisos** dentro de la v1.0, antes del UAT (v0.4 incorporó la regla del **paso final obligatorio** al finalizar un ticket y las pruebas automáticas; v0.3 incorporó los módulos Tipos de ticket, Banco de conocimiento, Resumen, Inventario, menú por módulos y la pantalla de login).

## 0. Cómo se organiza el trabajo (para todos los chats)
- Hay varios chats/tareas sobre el mismo repositorio. Este documento es la fuente común: **léelo antes de empezar y actualízalo al terminar** (sube la versión y añade a la sección 10).
- Chat de **funcionalidades generales** del sistema (login, layout, menú, mejoras transversales): mantiene este documento al día.
- Chats de módulos (Inventario, Banco, Tickets…) trabajan en sus carpetas/páginas; si tocan algo transversal (sesión, menú, estilos globales, SQL compartido), lo anotan aquí.
- El proyecto es **plataforma de varios módulos**, no solo tickets: por eso la pantalla de login ya no lleva el título "Tickets PSI".

## 1. Objetivo
Plataforma web interna para que el personal cree solicitudes, requerimientos e incidentes, y un equipo de administración los atienda con trazabilidad; además gestiona inventario de hardware/software y un banco de conocimiento.

## 2. Stack
- Frontend: React + Vite + TypeScript (React Router). Estilos en `frontend/src/styles.css`, modo claro/oscuro.
- Backend: Node.js + Express + TypeScript, capas rutas → controladores → servicios, validación con zod.
- Base de datos, autenticación e imágenes: Supabase (PostgreSQL con RLS, Auth, Storage).
- Inicio de sesión previsto: cuenta corporativa Microsoft (Entra ID / Azure) vía Supabase Auth.
- Pruebas automáticas: Vitest (`npm test` en `backend/` y en `frontend/`). Script de API: `node scripts/probar-api.mjs` (necesita el backend en modo `dev` y un Supabase de desarrollo).
- Correo: por definir. Control de versiones: Git + GitHub (repositorio privado `Monoleal/proyecto-pensemossi`).

## 3. Usuarios y roles
| Rol | Quiénes | Puede |
|---|---|---|
| Solicitante | Ingenieros y personal que use la plataforma | Crear tickets; ver solo los suyos, estado, historial y técnico asignado; adjuntar imágenes |
| Administración | 4 personas | Panel, Resumen, Banco de conocimiento, Inventario; aceptar tickets, cambiar estado, registrar pasos, ajustar urgencia |

Los usuarios no se crean a mano: con el login real entrarán con su cuenta Microsoft y un trigger crea su perfil (rol por defecto: solicitante). El rol de administración se asigna manualmente. Los permisos reales viven en el backend (`soloAdmin`); ocultar opciones del menú no es seguridad.

## 4. Tipos de ticket y formularios
Tres tipos (campo `tipo`), definidos en `backend/src/config/formularios.ts` (único archivo a tocar para cambiar campos; los valores van en la columna JSON `datos`):
1. **Solicitud**: creación/actualización de usuarios, ODS, contratos. Campos ODS y CW (con sugerencias de lo que esa persona ya usó) y descripción.
2. **Requerimiento**: pedir algo nuevo (aplicaciones, accesos, permisos). Requerimiento, urgencia, descripción.
3. **Incidente**: algo que dejó de funcionar. Incidente, urgencia, descripción.

Urgencia (baja/media/alta) la elige el solicitante y administración puede ajustarla. El título del ticket se arma automáticamente. Nota: el SQL `03` aún habla de `administrativo/técnico`; `08_tipos_ticket.sql` migra al esquema actual.

## 5. Ciclo de vida del ticket
Creado → Asignado → En proceso → Finalizado (sin saltos). Cada cambio, asignación, paso, comentario, ajuste de urgencia e imagen queda en el historial. Solo quien aceptó el ticket lo avanza; dos administradores no pueden aceptar el mismo ticket a la vez. Al aceptar, se abre el detalle del ticket.

**Paso final obligatorio (regla nueva; el número de RN se asigna al actualizar el SRS).** Ningún ticket puede quedar finalizado sin un paso que cuente cómo se resolvió. La regla se cumple de dos maneras:
- Ya hay un paso registrado **después** de que el ticket pasó a «En proceso» (el último evento entre pasos y cambios de estado es un paso); o
- El paso final llega **junto con el cierre** (campo `paso_final`, de 2 a 2000 caracteres): se registra como un paso y se finaliza en la misma operación.

Si no se cumple ninguna, el servidor responde **422** («Antes de finalizar registra un paso final que cuente cómo se resolvió el ticket») y el ticket sigue en proceso. La regla se aplica tanto al botón de finalizar como a «Finalizar y guardar en el banco»; en la pantalla, si todavía no hay un paso registrado, el diálogo de finalizar pide el paso final y no deja confirmar sin él. Solo quien tiene asignado el ticket puede finalizarlo (403 para los demás) y los estados siguen sin saltos (409).

## 6. Funcionalidades
Hechas:
- Creación de tickets con catálogo visual por tipo y validación en navegador y servidor; "Mis tickets" con búsqueda y filtros; imágenes adjuntas (5 por ticket, 5 MB, bucket privado, se pueden pegar pantallazos).
- Panel de administración con contadores, filtros (en la URL) y tarjetas clicables; ingreso directo por número (TCK-0001).
- **Resumen mensual** (admin): gráficos, tendencia y selector de mes.
- **Banco de conocimiento** (admin): al finalizar un ticket se guarda una entrada con #etiquetas; retirar/reactivar/editar con confirmación (SQL `07`).
- **Inventario** (admin) v1.0: Hardware, Software y Usuarios; licencias, equipos alquilados, alertas, historial automático por triggers, importación/exportación Excel (SQL `08_inventario`).
- Layout: menú lateral plegable por módulos y roles (`frontend/src/config/navegacion.ts`), modo oscuro, cabecera responsive.
- **Pruebas (Fase 5, 2026-11-11)**: 56 pruebas automáticas con Vitest (validaciones de formularios, banco e inventario; cálculos de costos, estados y alertas del inventario), script de API (42 casos aprobados, 0 fallos) y lista de casos de pantalla aprobada. Detalle y defectos en el documento «Fase 5 · Plan y casos de prueba» (v1.1).
- **Avisos** (v1.0, 2026-11-17): comunicados que **solo administración** crea, edita y resuelve (menú Tickets → Administración → *Avisos*, ruta `/avisos`), para informar fallas generales (Outlook, Teams, VPN…) **antes** de que alguien cree un ticket. Reglas:
  - Un aviso tiene título (3–120), mensaje (3–1000, **texto plano**), gravedad (*información / advertencia / falla*), servicio afectado opcional y retiro automático opcional (fecha futura).
  - Está **activo** hasta que administración lo **resuelve** (queda en el historial con quién y cuándo) o llega su fecha de retiro. No se borra. Un aviso resuelto no se puede editar.
  - **Visible solo cuando hay avisos activos**; sin avisos no se dibuja nada. Se ve en: (1) la **pantalla de login**, que pasa a dos columnas (login a la izquierda, panel «Avisos» a la derecha; en celular los avisos van arriba); (2) un **banner dentro de la app**, que el usuario puede ocultar (se recuerda en su navegador y reaparece si el aviso se edita); (3) la página **Crear ticket**, con la nota «es posible que no necesites crear un ticket».
  - La pantalla consulta cada 60 s y al volver a la pestaña. Si la consulta falla, no muestra error ni estorba el login.
  - **Seguridad:** `GET /api/avisos/activos` es el **único endpoint sin sesión** (la pantalla de login lo necesita) y publica solo los campos mínimos, sin nombres de personas. Crear, editar, resolver y ver el historial exigen rol administración. La tabla `avisos` no tiene lectura pública con la llave del navegador. El formulario advierte que el texto lo ve cualquier persona.
  - Código: SQL `database/10_avisos.sql` (incluido en `schema.sql`, que ahora crea **14 tablas**), backend `avisos.*` (rutas, controlador, servicio, esquema zod), frontend `PanelAvisos`, `TarjetaAviso`, `useAvisosActivos`, página `Avisos`. Pruebas: `backend/tests/avisos.test.ts` (9), casos A-01 a A-06 en `scripts/probar-api.mjs` y A-07 a A-13 en `docs/checklist-pruebas-pantalla.md`.
  - Para una versión posterior: línea de tiempo por aviso («Investigando → Resuelto»), ligar un aviso a un tipo de ticket, y envío por correo o Teams.
- **Pantalla de login (nueva, 2026-11-05)**: logo + "Bienvenido" + botón "Iniciar sesión con Microsoft" **desactivado con marca "Pronto"** + bloque "Modo de pruebas" con los usuarios de prueba. Ver sección 7.

Pendientes:
- Conectar el login con Microsoft (el botón sigue desactivado con «Pronto»). Antes de publicar: el límite de peticiones planeado para producción debe cubrir también `/api/avisos/activos`, que es público. Notificación por correo al finalizar. Protocolos y reglas (aparece en el menú como "Pronto").

## 7. Autenticación: estado actual y plan
Hoy (modo pruebas, `AUTH_MODE=dev`): el frontend guarda el id del usuario elegido y lo envía como cabecera `x-usuario-id` (`api/cliente.ts`); el backend lo resuelve en `middleware/autenticacion.ts`. El servidor se niega a arrancar en producción con este modo.

Estructura de la pantalla de login (`frontend/src/components/`):
- `PantallaLogin.tsx`: logo, "Bienvenido", botón de Microsoft (desactivado) y `<UsuariosPrueba />`.
- `UsuariosPrueba.tsx`: **temporal**. Lista los perfiles de `/api/dev/usuarios`; se oculta solo si el backend no la ofrece. **Para retirarlo**: borrar este archivo y su línea en `PantallaLogin.tsx` (y luego `routes/dev.ts` y `listarUsuariosDev`).
- Al conectar Azure: darle `onClick` al botón, quitar `disabled` y la marca "Pronto".

Plan de integración (cuando se retome): supabase-js en el frontend hace el OAuth con Azure; el frontend envía `Authorization: Bearer <token>`; `autenticar` valida el token y carga el perfil. Contrato mínimo para no tocar el resto de la app: `usuario`, `cargando`, `iniciarConMicrosoft()`, `salir()` en `SesionContext`. Pendientes para ese momento: volver a la URL pedida tras el login, estados de error (otro tenant, cancelado, sesión expirada), decidir quién puede entrar (todo el tenant vs lista de correos), y qué hace "Salir" con la sesión de Microsoft.
Por parte de Azure: registrar la app (Client ID, Tenant ID, Client Secret), URI de redirección = callback de Supabase (`https://<proyecto>.supabase.co/auth/v1/callback`); el secreto caduca (máx. 24 meses): dejar recordatorio.

## 8. Decisiones y pendientes
| Tema | Estado |
|---|---|
| Etapa actual | Solo desarrollo; **no sale a producción aún**, por eso no se tocan permisos de acceso ni dominios |
| Usuarios de prueba | Provisionales; se eliminan al integrar Microsoft |
| Nombre de la plataforma | La pantalla de login solo dice "Bienvenido"; título de pestaña "Pensemos SI". Nombre definitivo por decidir |
| Dominio / hosting | Aplazado (Azure preferido si TI lo respalda). Preguntas para TI: subdominio, suscripción, políticas de datos, acceso interno/externo, mantenimiento |
| Plan de Supabase | Gratuito en desarrollo; revisar Pro (~25 USD/mes) para producción |
| Correo de notificaciones | Evaluar Resend vs correo de Microsoft 365 |
| Compartir con compañeros | Invitarlos al repo privado, cada uno con su proyecto de Supabase (requiere README, SQL consolidado y script de usuarios de prueba) |
| Categorías de tickets | Por refinar |

## 9. Hoja de ruta
1. ✅ TypeScript, capas, Git/GitHub. 2. ✅ Modelo de datos con RLS. 3. ✅ Crear ticket y "Mis tickets". 4. ✅ Panel, estados e historial. 5. ✅ Imágenes, búsqueda, filtros, sugerencias. 6. ✅ Tres tipos de ticket, Banco de conocimiento, Resumen, menú por módulos, Inventario v1.0. 7. ⏳ Mejoras generales (en curso; login ya construido, falta conectarlo). Pruebas de la Fase 5: primera ronda hecha el 2026-11-11 (pendientes: I-20, cambio directo en SQL de I-15, recorrido completo contra un Supabase nuevo y UAT). 8. ⏳ Login con Microsoft. 9. ⏳ Notificación por correo. 10. ⏳ Despliegue. 11. ⏳ Documentación (diagrama de BD, manuales).

## 10. Bitácora de cambios
- v0.5 (2026-11-17): módulo **Avisos** dentro de la v1.0 (sección 6). `schema.sql` pasa de 13 a **14 tablas** (el plan de despliegue y la lista de verificación de la fase 1 deben decir 14). Pantalla de login a dos columnas cuando hay avisos; banner en la app y en Crear ticket. Impacto en documentos: Fase 1 (SRS) y Fase 5 (casos de prueba) deben añadir los requisitos y casos de Avisos.
- v0.4 (2026-11-11): regla del paso final obligatorio al finalizar (sección 5; cierra DEF-02 de la Fase 5); pruebas automáticas con Vitest y script de API; resultados de la primera ronda de pruebas (Fase 5).
- v0.3 (2026-11-05): documento movido también a `docs/` en el repo; añadidos módulos nuevos; pantalla de login reestructurada (`SelectorUsuarioDev` → `PantallaLogin` + `UsuariosPrueba`); título de pestaña "Pensemos SI".
- v0.2 (2026-10-28): TypeScript, estructura en capas, avance base.
