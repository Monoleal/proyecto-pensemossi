import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import { NotificacionesProvider } from './context/NotificacionesContext';
import { TemaProvider } from './context/TemaContext';
import { SesionProvider } from './context/SesionContext';
import './styles.css';

const raiz = document.getElementById('root');
if (!raiz) throw new Error('No se encontró el elemento #root en index.html');

ReactDOM.createRoot(raiz).render(
  <React.StrictMode>
    <BrowserRouter>
      <TemaProvider>
      <SesionProvider>
        <NotificacionesProvider>
          <App />
        </NotificacionesProvider>
      </SesionProvider>
      </TemaProvider>
    </BrowserRouter>
  </React.StrictMode>
);
