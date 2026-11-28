import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { FaCalendarDays, FaClock, FaArrowLeft, FaPen, FaGift } from 'react-icons/fa6';
import api from '../api';
import { registrarReservaCita } from '../analytics';
import { formatoHora12 } from '../utils/tiempo';
import { cierreDelDia, rangoLegible } from '../utils/cierres';
import {
  instanteEnGuadalajara, hoyEnGuadalajara, diaSemanaEnGuadalajara,
  aMinutos, aHHMM, relojDesfasado,
} from '../utils/guadalajara';

function Reservar() {
  const { id } = useParams();
  const navigate = useNavigate();
  
  const [servicio, setServicio] = useState(null);
  const [fecha, setFecha] = useState('');
  const [hora, setHora] = useState('');
  const [notas, setNotas] = useState('');
  const [mensaje, setMensaje] = useState({ texto: '', tipo: '' });
  
  const [horariosDinamicos, setHorariosDinamicos] = useState([]);
  const [cargandoHoras, setCargandoHoras] = useState(false);

  // Horario de la barbería, configurable por el barbero desde su panel
  const [horarioSemanal, setHorarioSemanal] = useState(null);
  // Vacaciones y cierres: días en los que no se toman citas
  const [cierres, setCierres] = useState([]);

  useEffect(() => {
    if (!localStorage.getItem('token')) navigate('/login');
  }, [navigate]);

  useEffect(() => {
    const cargarServicio = async () => {
      try {
        const res = await api.get('/servicios');
        const servicioEncontrado = res.data.find(s => s._id === id);
        setServicio(servicioEncontrado);
      } catch (err) {
        console.error("Error al cargar servicio:", err);
      }
    };
    cargarServicio();
    setNotas(new URLSearchParams(window.location.search).get('notas') || '');
  }, [id]);

  useEffect(() => {
    const cargarHorarios = async () => {
      try {
        const res = await api.get('/horarios');
        // Indexamos por día de la semana para buscarlo directo
        const porDia = {};
        res.data.forEach(h => { porDia[h.diaSemana] = h; });
        setHorarioSemanal(porDia);
      } catch (err) {
        console.error('Error al cargar horarios:', err);
      }
    };
    cargarHorarios();

    api.get('/cierres')
      .then(res => setCierres(res.data))
      .catch(err => console.error('Error al cargar cierres:', err));
  }, []);

  const manejarCambioFecha = (e) => {
    const fechaSeleccionada = e.target.value;
    setMensaje({ texto: '', tipo: '' });
    setFecha(fechaSeleccionada);
    setHora('');
  };

  useEffect(() => {
    if (!fecha || !servicio || !horarioSemanal) return;

    const generarHorarios = async () => {
      setCargandoHoras(true);
      setHorariosDinamicos([]);
      setMensaje({ texto: '', tipo: '' });

      try {
        const horario = horarioSemanal[diaSemanaEnGuadalajara(fecha)];

        if (!horario || !horario.abierto) {
          setMensaje({ texto: 'La barbería no abre este día. Elige otra fecha.', tipo: 'error' });
          return;
        }

        const cierre = cierreDelDia(cierres, fecha);
        if (cierre) {
          setMensaje({
            texto: `Cerrado ${rangoLegible(cierre)}${cierre.motivo ? ` por ${cierre.motivo}` : ''}. Elige otra fecha.`,
            tipo: 'error',
          });
          return;
        }

        const token = localStorage.getItem('token');
        const res = await api.get(`/citas/disponibilidad/${fecha}`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        const bloquesOcupados = res.data;

        // Las horas se calculan en minutos del día de Guadalajara y sólo se
        // convierten a instante para comparar: así el celular del cliente,
        // esté en la zona que esté, ve y reserva la hora de la barbería.
        const horariosDisponibles = [];
        const ahora = new Date();
        const duracionMin = servicio.duracionMinutos;
        const cierreMin = aMinutos(horario.cierre);

        for (let min = aMinutos(horario.apertura); min + duracionMin <= cierreMin; min += duracionMin) {
          const inicio = instanteEnGuadalajara(fecha, aHHMM(min));
          const fin = new Date(inicio.getTime() + duracionMin * 60000);
          const faltanHoras = (inicio - ahora) / (1000 * 60 * 60);

          const hayChoque = bloquesOcupados.some(bloque => (
            inicio < new Date(bloque.end) && fin > new Date(bloque.start)
          ));

          if (faltanHoras >= 1 && !hayChoque) horariosDisponibles.push(aHHMM(min));
        }

        setHorariosDinamicos(horariosDisponibles);
        
        if (horariosDisponibles.length === 0) {
          setMensaje({ texto: 'La agenda de este día está completamente llena o ya es muy tarde.', tipo: 'error' });
        }
      } catch {
        setMensaje({ texto: 'Error al verificar disponibilidad con el calendario.', tipo: 'error' });
      } finally {
        setCargandoHoras(false);
      }
    };

    generarHorarios();
  }, [fecha, servicio, horarioSemanal, cierres]);

  const manejarEnvio = async (e) => {
    e.preventDefault();
    
    const fechaSeleccionada = instanteEnGuadalajara(fecha, hora);
    const ahora = new Date();
    const diferenciaHoras = (fechaSeleccionada - ahora) / (1000 * 60 * 60);

    if (diferenciaHoras < 1) {
      setMensaje({ texto: 'Por favor, agenda con al menos 1 hora de anticipación.', tipo: 'error' });
      return;
    }

    setMensaje({ texto: 'Procesando tu lugar...', tipo: 'info' });

    try {
      const token = localStorage.getItem('token');
      await api.post('/citas',
        {
          servicio: id,
          fechaHora: fechaSeleccionada.toISOString(),
          notas: notas,
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      // La cita quedó agendada: se reporta como conversión con el precio real cobrado
      registrarReservaCita({
        valor: servicio.precio
      });

      setMensaje({ texto: '¡Cita agendada con éxito! Te esperamos.', tipo: 'exito' });
      setTimeout(() => navigate('/perfil'), 2500);

    } catch (error) {
      setMensaje({ 
        texto: error.response?.data?.mensaje || 'Error al agendar. Alguien acaba de ganar este lugar.', 
        tipo: 'error' 
      });
    }
  };

  if (!servicio) return <div className="min-h-screen bg-negro-barber flex items-center justify-center text-dorado font-bold">CARGANDO SERVICIO...</div>;

  return (
    <div className="min-h-screen bg-gray-100 flex items-center justify-center p-4">
      <div className="bg-white max-w-md w-full rounded-2xl shadow-2xl overflow-hidden border border-gray-200">
        
        <div className="bg-negro-barber p-8 text-center border-b-4 border-dorado">
          <h2 className="text-dorado text-xs font-black tracking-[0.2em] uppercase mb-2">Reserva tu experiencia</h2>
          <h1 className="text-white text-3xl font-bold">{servicio.nombre}</h1>
          
          <p className="text-gray-400 mt-2 font-medium">
              ${servicio.precio} MXN{' '}• {servicio.duracionMinutos} min
          </p>
        </div>

        <form onSubmit={manejarEnvio} className="p-8">
          {mensaje.texto && (
            <div className={`p-4 rounded-xl mb-6 text-center text-sm font-bold border animate-in fade-in ${
              mensaje.tipo === 'error' ? 'bg-red-50 border-red-200 text-red-700' : 
              mensaje.tipo === 'exito' ? 'bg-amber-50 border-dorado text-amber-900' : 
              'bg-blue-50 border-blue-200 text-blue-700'
            }`}>
              {mensaje.texto}
            </div>
          )}

          <div className="mb-6">
            <label className="flex items-center gap-2 text-negro-barber font-black text-xs uppercase tracking-widest mb-3">
              <FaCalendarDays className="text-dorado" /> Selecciona el día
            </label>
            <input 
              type="date" 
              required
              min={hoyEnGuadalajara()}
              value={fecha}
              onChange={manejarCambioFecha}
              className="w-full border-2 border-gray-100 p-4 rounded-xl focus:border-dorado focus:outline-none transition-colors bg-gray-50 font-bold"
            />
          </div>

          {cargandoHoras && (
            <div className="flex justify-center my-8">
              <div className="w-8 h-8 border-4 border-gray-200 border-t-dorado rounded-full animate-spin"></div>
            </div>
          )}

          {fecha && !cargandoHoras && horariosDinamicos.length > 0 && (
            <div className="mb-6 animate-in fade-in duration-300">
              <label className="flex items-center gap-2 text-negro-barber font-black text-xs uppercase tracking-widest mb-3">
                <FaClock className="text-dorado" /> Selecciona la hora
              </label>
              {relojDesfasado() && (
                <p className="-mt-2 mb-3 text-[11px] text-gray-500">
                  Las horas son de Guadalajara, que no es la hora de tu dispositivo.
                </p>
              )}
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                {horariosDinamicos.map(h => (
                  <button
                    key={h}
                    type="button"
                    onClick={() => setHora(h)}
                    className={`py-3 rounded-xl text-xs font-black transition-all ${
                      hora === h 
                      ? 'bg-dorado text-negro-barber shadow-lg shadow-dorado/30 scale-105' 
                      : 'bg-gray-100 text-gray-500 hover:bg-dorado/20 hover:text-negro-barber'
                    }`}
                  >
                    {formatoHora12(h)}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="mb-8">
            <label className="flex items-center gap-2 text-negro-barber font-black text-xs uppercase tracking-widest mb-3">
              <FaPen className="text-dorado" /> ¿Alguna nota especial?
            </label>
            <textarea 
              value={notas}
              onChange={(e) => setNotas(e.target.value)}
              placeholder="Ej: Taper fade, corte con navaja..."
              className="w-full border-2 border-gray-100 p-4 rounded-xl focus:border-dorado focus:outline-none transition-colors bg-gray-50 font-medium text-sm resize-none"
              rows="3"
            ></textarea>
          </div>

          <button 
            type="submit" 
            disabled={!fecha || !hora || cargandoHoras}
            className="w-full bg-negro-barber text-dorado font-black py-5 rounded-xl hover:bg-dorado hover:text-negro-barber disabled:opacity-30 disabled:grayscale transition-all shadow-xl uppercase tracking-widest text-sm"
          >
            Confirmar Cita
          </button>

          <div className="text-center mt-6">
            <Link to="/" className="inline-flex items-center gap-2 text-gray-400 hover:text-red-500 transition font-black text-[10px] tracking-widest uppercase">
              <FaArrowLeft /> CANCELAR
            </Link>
          </div>
        </form>
      </div>
    </div>
  );
}

export default Reservar;