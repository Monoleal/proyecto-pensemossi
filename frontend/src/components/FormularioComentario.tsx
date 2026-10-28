import { useState, type FormEvent, type KeyboardEvent } from 'react';
import { agregarComentario } from '../api/tickets';
import { mensajeDe } from '../utils/formato';

const MAX = 2000;

interface Props {
  ticketId: number;
  onEnviado: () => Promise<void>; // para que la página recargue el historial
}

export default function FormularioComentario({ ticketId, onEnviado }: Props) {
  const [texto, setTexto] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');

  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!texto.trim()) return;
    setEnviando(true);
    setError('');
    try {
      await agregarComentario(ticketId, texto);
      setTexto('');
      await onEnviado();
    } catch (err) {
      setError(mensajeDe(err));
    } finally {
      setEnviando(false);
    }
  }

  // Ctrl+Enter envía, como en la mayoría de los chats
  function alPulsar(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.ctrlKey && e.key === 'Enter') e.currentTarget.form?.requestSubmit();
  }

  return (
    <form className="comentario-nuevo" onSubmit={enviar}>
      <label htmlFor="comentario">Escribir un comentario</label>
      <textarea
        id="comentario"
        rows={3}
        maxLength={MAX}
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        onKeyDown={alPulsar}
        disabled={enviando}
        placeholder="Agrega información, responde una duda del técnico..."
      />
      <div className="comentario-nuevo__pie">
        <small className="campo__ayuda">
          {texto.length}/{MAX} · Ctrl+Enter para enviar
        </small>
        <button type="submit" disabled={enviando || !texto.trim()}>
          {enviando ? 'Enviando...' : 'Enviar comentario'}
        </button>
      </div>
      {error && <p className="error">{error}</p>}
    </form>
  );
}
