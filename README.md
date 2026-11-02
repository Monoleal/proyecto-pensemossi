# Iniciativa PSI

Arquitectura: **React (Vite)** en `frontend/` + **Node.js/Express** en `backend/` + **Supabase** (base de datos).

## Primer uso (PowerShell)

```powershell
# Backend
cd backend
npm install
copy .env.example .env     # luego edita .env con tus llaves de Supabase
npm run dev                # http://localhost:3001/api/health

# Frontend (otra terminal)
cd frontend
npm install
npm run dev                # http://localhost:5173
```

## Panel "Personal" (rama `feature/personal`)

Panel para compartir el listado del personal: alguien con permiso sube un Excel, el resto lo consulta y ve qué cambió (punto rojo en la cabecera).

**Activarlo** (una sola vez, en Supabase → SQL Editor, en este orden):

1. `database/07_permisos.sql` (permisos independientes del rol)
2. `database/08_personal.sql` (empleados, cargas, registro de cambios)
2b. `database/09_personal_edicion.sql` (edición desde la plataforma, control de edición simultánea, registro de exportaciones)
3. Dar permisos a cada persona (hay ejemplos al final de `07_permisos.sql`): `personal_ver` (observador) y `personal_cargar` (sube el Excel), `personal_editar` (agrega, edita, retira y reactiva desde la plataforma) y `personal_exportar` (descarga a Excel; queda registrado).
4. En `backend/`: `npm install` (se agregó `exceljs`).

**Probarlo**: en `scripts/datos-ejemplo/` hay dos Excel con datos ficticios. Sube el `1` (carga inicial) y luego el `2` (cambios de contrato, un retiro y un ingreso) con otro usuario observando.

El formato de columnas del Excel se ajusta en `backend/src/config/personal.ts`.
