import { Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import SelectorUsuarioDev from './components/SelectorUsuarioDev';
import { useSesion } from './context/SesionContext';
import MisTickets from './pages/MisTickets';

export default function App() {
  const { usuario, cargando } = useSesion();

  if (cargando) return <p className="estado">Cargando...</p>;
  if (!usuario) return <SelectorUsuarioDev />;

  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Navigate to="/mis-tickets" replace />} />
        <Route path="/mis-tickets" element={<MisTickets />} />
        <Route path="*" element={<p className="estado">Página no encontrada</p>} />
      </Route>
    </Routes>
  );
}
