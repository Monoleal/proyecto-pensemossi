import { Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import SelectorUsuarioDev from './components/SelectorUsuarioDev';
import { useSesion } from './context/SesionContext';
import DetalleTicket from './pages/DetalleTicket';
import MisTickets from './pages/MisTickets';
import NuevoTicket from './pages/NuevoTicket';
import Panel from './pages/Panel';
import Personal from './pages/Personal';
import PersonalCarga from './pages/PersonalCarga';
import Resumen from './pages/Resumen';
import { tienePermiso } from './utils/personal';

export default function App() {
  const { usuario, cargando } = useSesion();

  if (cargando) return <p className="estado">Cargando...</p>;
  if (!usuario) return <SelectorUsuarioDev />;
  const esAdmin = usuario.rol === 'administracion';

  return (
    <Routes>
      <Route element={<Layout />}>
        <Route
          index
          element={<Navigate to={esAdmin ? '/panel' : '/mis-tickets'} replace />}
        />
        {/* Solo administración entra al panel (el backend también lo exige) */}
        <Route
          path="/panel"
          element={esAdmin ? <Panel /> : <Navigate to="/mis-tickets" replace />}
        />
        <Route
          path="/resumen"
          element={esAdmin ? <Resumen /> : <Navigate to="/mis-tickets" replace />}
        />
        {/* Panel Personal: cada ruta exige su permiso (el backend también lo exige) */}
        <Route
          path="/personal"
          element={tienePermiso(usuario, 'personal_ver') ? <Personal /> : <Navigate to="/" replace />}
        />
        <Route
          path="/personal/carga"
          element={tienePermiso(usuario, 'personal_cargar') ? <PersonalCarga /> : <Navigate to="/" replace />}
        />
        <Route path="/tickets/:id" element={<DetalleTicket />} />
        <Route path="/mis-tickets" element={<MisTickets />} />
        <Route path="/nuevo-ticket" element={<NuevoTicket />} />
        <Route path="*" element={<p className="estado">Página no encontrada</p>} />
      </Route>
    </Routes>
  );
}
