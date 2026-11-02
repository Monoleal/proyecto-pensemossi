import { NavLink } from 'react-router-dom';
import { useNovedadesPersonal } from '../context/NovedadesPersonalContext';
import '../styles-personal.css';

// Pestaña "Personal" de la cabecera, con el punto rojo cuando hay cambios sin ver
export default function EnlacePersonal() {
  const { sinLeer } = useNovedadesPersonal();
  return (
    <NavLink to="/personal" className="enlace-personal">
      Personal
      {sinLeer > 0 && (
        <span className="punto-rojo" role="status" aria-label={`${sinLeer} cambios sin ver en Personal`}>
          {sinLeer > 9 ? '9+' : sinLeer}
        </span>
      )}
    </NavLink>
  );
}
