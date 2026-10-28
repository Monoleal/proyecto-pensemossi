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
