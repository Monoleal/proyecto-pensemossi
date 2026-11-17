import { Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import PantallaLogin from './components/PantallaLogin';
import { NovedadesProvider } from './context/NovedadesContext';
import { useSesion } from './context/SesionContext';
import Avisos from './pages/Avisos';
import Banco from './pages/Banco';
import DetalleTicket from './pages/DetalleTicket';
import InventarioHardware from './pages/InventarioHardware';
import InventarioSoftware from './pages/InventarioSoftware';
import InventarioUsuarios from './pages/InventarioUsuarios';
import MisTickets from './pages/MisTickets';
import NuevoTicket from './pages/NuevoTicket';
import Panel from './pages/Panel';
import Resumen from './pages/Resumen';

export default function App() {
  const { usuario, cargando } = useSesion();

  if (cargando) return <p className="estado">Cargando...</p>;
  if (!usuario) return <PantallaLogin />;
  const esAdmin = usuario.rol === 'administracion';

  return (
    <NovedadesProvider>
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
        <Route
          path="/avisos"
          element={esAdmin ? <Avisos /> : <Navigate to="/mis-tickets" replace />}
        />
        <Route
          path="/banco"
          element={esAdmin ? <Banco /> : <Navigate to="/mis-tickets" replace />}
        />
        {/* Inventario: solo administración (el backend también lo exige) */}
        <Route path="/inventario" element={<Navigate to={esAdmin ? '/inventario/hardware' : '/mis-tickets'} replace />} />
        <Route path="/inventario/hardware" element={esAdmin ? <InventarioHardware /> : <Navigate to="/mis-tickets" replace />} />
        <Route path="/inventario/software" element={esAdmin ? <InventarioSoftware /> : <Navigate to="/mis-tickets" replace />} />
        <Route path="/inventario/usuarios" element={esAdmin ? <InventarioUsuarios /> : <Navigate to="/mis-tickets" replace />} />
        <Route path="/tickets/:id" element={<DetalleTicket />} />
        <Route path="/mis-tickets" element={<MisTickets />} />
        <Route path="/nuevo-ticket" element={<NuevoTicket />} />
        <Route path="*" element={<p className="estado">Página no encontrada</p>} />
      </Route>
    </Routes>
    </NovedadesProvider>
  );
}
