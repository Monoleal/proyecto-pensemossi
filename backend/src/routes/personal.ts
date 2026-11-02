import express, { Router } from 'express';
import { MAX_ARCHIVO_BYTES, MIME_XLSX } from '../config/personal.js';
import * as ctrl from '../controllers/personal.controller.js';
import { autenticar, exigirPermiso } from '../middleware/autenticacion.js';

const router = Router();

// El Excel viaja como cuerpo binario (igual que las imágenes de los tickets)
const cuerpoExcel = express.raw({ type: MIME_XLSX, limit: MAX_ARCHIVO_BYTES });

router.use(autenticar);

// Observadores (personal_ver; cualquier permiso personal_* lo incluye)
router.get('/', exigirPermiso('personal_ver'), ctrl.listar);
router.get('/novedades', exigirPermiso('personal_ver'), ctrl.novedades);
router.get('/cambios', exigirPermiso('personal_ver'), ctrl.cambios);
router.post('/cambios/vistos', exigirPermiso('personal_ver'), ctrl.marcarVistos);

// Exportar a Excel (personal_exportar)
router.get('/exportar', exigirPermiso('personal_exportar'), ctrl.exportar);

// Carga de Excel (personal_cargar)
router.post('/carga/previa', exigirPermiso('personal_cargar'), cuerpoExcel, ctrl.previa);
router.post('/carga/aplicar', exigirPermiso('personal_cargar'), ctrl.aplicar);

// Edición desde la plataforma (personal_editar)
router.post('/', exigirPermiso('personal_editar'), ctrl.agregar);
router.patch('/:id', exigirPermiso('personal_editar'), ctrl.editar);
router.post('/:id/retirar', exigirPermiso('personal_editar'), ctrl.retirar);
router.post('/:id/reactivar', exigirPermiso('personal_editar'), ctrl.reactivar);

export default router;
