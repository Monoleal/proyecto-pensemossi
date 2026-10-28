import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './styles.css';

const raiz = document.getElementById('root');
if (!raiz) throw new Error('No se encontró el elemento #root en index.html');

ReactDOM.createRoot(raiz).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
