// Utilidades de fecha y hora compartidas por el sitio y el panel.
// Todo se interpreta en hora de Guadalajara, que es donde está la barbería.
import {
  instanteEnGuadalajara, diaSemanaEnGuadalajara, diaDe, horaDe, aMinutos, aHHMM,
} from './guadalajara';

// Duraciones posibles de un servicio, en minutos
export const DURACIONES = [15, 30, 45, 60, 75, 90, 105, 120];

// 75 -> "1 h 15 min", 60 -> "1 hora", 30 -> "30 min"
export const etiquetaDuracion = (minutos) => {
  const total = Number(minutos) || 0;
  const horas = Math.floor(total / 60);
  const resto = total % 60;
  if (!horas) return `${resto} min`;
  if (!resto) return horas === 1 ? '1 hora' : `${horas} horas`;
  return `${horas} h ${resto} min`;
};

// Acepta un Date, una fecha ISO o un texto "HH:MM" y devuelve "1:30 PM".
// Las fechas se leen siempre en hora de Guadalajara: si no, un equipo con el
// reloj en otra zona mostraría las citas a una hora que no es.
export const formatoHora12 = (valor) => {
  let horas;
  let minutos;

  if (typeof valor === 'string' && /^\d{1,2}:\d{1,2}$/.test(valor)) {
    // Sólo "HH:MM" exacto: una fecha ISO también trae dos puntos y no debe
    // tomarse por una hora suelta
    [horas, minutos] = valor.split(':').map(Number);
  } else {
    const fecha = new Date(valor);
    if (Number.isNaN(fecha.getTime())) return '';
    [horas, minutos] = horaDe(fecha).split(':').map(Number);
  }

  const sufijo = horas >= 12 ? 'PM' : 'AM';
  const h12 = horas % 12 === 0 ? 12 : horas % 12;
  return `${h12}:${String(minutos).padStart(2, '0')} ${sufijo}`;
};

// Versión corta para la rejilla del calendario: "1 PM", "11 AM"
export const horaCorta = (horas) => {
  const sufijo = horas >= 12 ? 'PM' : 'AM';
  const h12 = horas % 12 === 0 ? 12 : horas % 12;
  return `${h12} ${sufijo}`;
};

// ── Días y horas, siempre en Guadalajara ────────────────────────────────────
// Un "día" se representa como el mediodía de aquí: así sumar o restar días es
// sumar milisegundos (México ya no cambia de horario) y nunca se corre uno.

// "AAAA-MM-DD" del día al que pertenece ese instante aquí. Si ya viene un día
// escrito así, se devuelve tal cual: "new Date('2026-12-01')" se entendería
// como medianoche en UTC, que aquí todavía es el 30 de noviembre.
export const claveDia = (fecha) => (
  typeof fecha === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(fecha) ? fecha : diaDe(fecha)
);

export const mismoDia = (a, b) => claveDia(a) === claveDia(b);

// "2026-12-01" -> el mediodía de ese día aquí
export const anclaDia = (dia) => instanteEnGuadalajara(dia, '12:00');

// Partes de la fecha, vistas desde aquí
export const diaSemanaDe = (fecha) => diaSemanaEnGuadalajara(claveDia(fecha));
export const numeroDia = (fecha) => Number(claveDia(fecha).slice(8, 10));
export const mesDe = (fecha) => Number(claveDia(fecha).slice(5, 7)) - 1;
export const anioDe = (fecha) => Number(claveDia(fecha).slice(0, 4));

// Lunes de la semana a la que pertenece la fecha
export const inicioSemana = (fecha) => {
  const ancla = anclaDia(claveDia(fecha));
  const dia = diaSemanaDe(ancla); // 0 = domingo
  return sumarDias(ancla, dia === 0 ? -6 : 1 - dia);
};

export const sumarDias = (fecha, dias) => new Date(new Date(fecha).getTime() + dias * 86400000);

// Minutos transcurridos desde la medianoche de aquí
export const minutosDelDia = (fecha) => aMinutos(horaDe(fecha));

// El instante de ese día a esos minutos: "el martes a los 930 minutos" = 3:30 PM
export const fechaEnMinutos = (fecha, minutos) => instanteEnGuadalajara(claveDia(fecha), aHHMM(minutos));

// "13:00" -> 780
export const hhmmAMinutos = (hhmm) => {
  const [h, m] = String(hhmm).split(':').map(Number);
  return h * 60 + (m || 0);
};

export const NOMBRES_DIA = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
export const NOMBRES_DIA_CORTO = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
export const NOMBRES_MES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio',
  'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
