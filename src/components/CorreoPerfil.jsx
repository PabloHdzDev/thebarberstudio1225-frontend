import { useEffect, useState } from 'react';
import { FaEnvelope, FaCircleCheck, FaCircleExclamation } from 'react-icons/fa6';
import api from '../api';

const boton = 'rounded-lg bg-negro-barber px-4 py-2.5 text-xs font-bold text-dorado hover:bg-marron disabled:opacity-50';
const campo = 'mt-1 block w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm font-normal focus:outline-dorado';

export default function CorreoPerfil({ perfil, actualizar }) {
  const [editar, setEditar] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState(null);
  const { email, emailEstado, emailVerificado } = perfil;
  const formatoInvalido = perfil.emailFormatoValido === false;
  const rechazado = formatoInvalido || emailEstado === 'rechazado';
  const fallo = rechazado || emailEstado === 'error';
  const confirmado = emailVerificado && !fallo;
  const enviando = emailEstado === 'enviando';

  useEffect(() => {
    // El registro termina antes de que Gmail responda. Al volver desde el
    // enlace de confirmación también se actualiza la pestaña original.
    let activo = true;
    const refrescar = async () => {
      try {
        const { data } = await api.get('/auth/perfil');
        if (activo) {
          actualizar(data);
          if (data.emailVerificado && !emailVerificado) setAviso(null);
        }
      } catch {
        // Conservar los datos que ya se mostraban si falla la consulta.
      }
    };
    if (ocupado || editar) return;
    const tiempos = enviando ? [2000, 6000, 15000, 30000, 60000] : [];
    const timers = tiempos.map(ms => setTimeout(refrescar, ms));
    window.addEventListener('focus', refrescar);
    return () => {
      activo = false;
      timers.forEach(clearTimeout);
      window.removeEventListener('focus', refrescar);
    };
  }, [enviando, ocupado, editar, actualizar, emailVerificado]);

  async function solicitar(event) {
    event?.preventDefault();
    const cambio = Boolean(event);
    const datos = cambio && Object.fromEntries(new FormData(event.currentTarget));
    setOcupado(true);
    setAviso(null);
    try {
      const { data } = cambio
        ? await api.put('/auth/cambiar-correo', datos)
        : await api.post('/auth/reenviar-verificacion');
      actualizar(prev => ({
        ...prev,
        email: data.email ?? prev.email,
        emailFormatoValido: cambio ? true : prev.emailFormatoValido,
        emailVerificado: cambio ? false : data.verificado ?? prev.emailVerificado,
        emailEstado: data.emailEstado ?? prev.emailEstado,
      }));
      setEditar(false);
      setAviso({ texto: data.mensaje, error: ['error', 'rechazado'].includes(data.emailEstado) });
    } catch (error) {
      const datosError = error.response?.data;
      if (datosError?.emailEstado) actualizar(prev => ({ ...prev, emailEstado: datosError.emailEstado }));
      setAviso({ texto: datosError?.mensaje || 'No se pudo confirmar la operación. Actualiza la página.', error: true });
    } finally {
      setOcupado(false);
    }
  }

  let titulo = 'Confirma tu correo';
  let ayuda = 'Si no encuentras el enlace, revisa la carpeta de spam o pide otro. Puedes seguir reservando.';
  if (formatoInvalido) {
    titulo = 'Corrige tu dirección de correo';
    ayuda = 'El formato no es válido. Escribe una dirección como nombre@ejemplo.com para recibir tus correos.';
  } else if (rechazado) {
    titulo = 'Revisa tu dirección de correo';
    ayuda = 'La dirección fue rechazada. Comprueba que esté bien escrita para recibir tus recordatorios y recuperar tu contraseña.';
  } else if (fallo) {
    titulo = 'No pudimos enviar el último correo';
    ayuda = 'Puede ser un problema temporal. Intenta enviar un enlace de confirmación en unos minutos.';
  } else if (enviando) {
    titulo = 'Estamos enviando tu enlace';
    ayuda = 'Puedes seguir usando tu cuenta mientras llega.';
  } else if (confirmado) {
    titulo = 'Correo confirmado';
    ayuda = '';
  }

  const Icono = fallo ? FaCircleExclamation : confirmado ? FaCircleCheck : FaEnvelope;
  const color = fallo ? 'border-red-300 text-red-700' : confirmado ? 'border-green-200 text-green-700' : 'border-dorado text-marron';
  return (
    <section aria-label="Correo de la cuenta" className={`rounded-2xl bg-white shadow-sm border-l-4 p-5 ${color}`}>
      <div className="flex flex-col sm:flex-row sm:items-center gap-4">
        <div className="flex-1 min-w-0">
          <h2 className="flex items-center gap-2 font-black text-sm"><Icono aria-hidden="true" /> {titulo}</h2>
          <p className="mt-1 text-sm font-bold text-negro-barber wrap-break-word">{email}</p>
          {ayuda && <p className="mt-1 text-xs text-gray-600 leading-relaxed">{ayuda}</p>}
        </div>
        {!editar && (
          <div className="flex flex-wrap gap-3 items-center">
            <button type="button" disabled={ocupado} onClick={() => { setAviso(null); setEditar(true); }}
              className={rechazado ? boton : 'text-xs text-marron font-bold underline underline-offset-4'}>
              {rechazado ? 'Corregir correo' : 'Cambiar correo'}
            </button>
            {!formatoInvalido && (!confirmado || enviando) && (
              <button type="button" disabled={ocupado} onClick={() => solicitar()} className={boton}>
                {ocupado ? 'Enviando…' : fallo ? 'Reintentar envío' : 'Reenviar enlace'}
              </button>
            )}
          </div>
        )}
      </div>
      {editar && (
        <form onSubmit={solicitar} className="mt-4 border-t border-gray-100 pt-4 text-negro-barber text-xs">
          <p>Usarás la nueva dirección para iniciar sesión. Te enviaremos un enlace para confirmarla.</p>
          <div className="my-4 grid sm:grid-cols-2 gap-3 font-bold">
            <label>Nuevo correo
              <input name="email" type="email" autoComplete="email" defaultValue={email} maxLength={254} required className={campo} />
            </label>
            <label>Contraseña actual
              <input name="contrasenaActual" type="password" autoComplete="current-password" required className={campo} />
            </label>
          </div>
          <button disabled={ocupado} className={boton}>{ocupado ? 'Guardando…' : 'Guardar y enviar enlace'}</button>
          <button type="button" disabled={ocupado} className="ml-4 font-bold"
            onClick={() => { setEditar(false); setAviso(null); }}>Cancelar</button>
        </form>
      )}
      {aviso && <p role="status" className={`text-xs font-bold mt-3 ${aviso.error ? 'text-red-700' : 'text-green-700'}`}>{aviso.texto}</p>}
    </section>
  );
}
