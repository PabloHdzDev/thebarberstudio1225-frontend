// La barbería está en Guadalajara. Todo lo que el cliente agenda se interpreta
// en esa hora, aunque su celular esté en otra zona o mal configurado: si no,
// alguien con el teléfono en otro huso reservaba a una hora distinta de la que
// veía en pantalla.
//
// México ya no cambia de horario, así que el desfase es -06:00 todo el año.
export const ZONA = 'America/Mexico_City';
const DESFASE = '-06:00';

// "2026-12-01" + "11:00" -> el instante exacto de esa hora en Guadalajara
export const instanteEnGuadalajara = (dia, hhmm) => new Date(`${dia}T${hhmm}:00${DESFASE}`);

// Hoy aquí, como "AAAA-MM-DD"
export const hoyEnGuadalajara = () => new Date().toLocaleDateString('en-CA', { timeZone: ZONA });

// El día de la semana de una fecha "AAAA-MM-DD" (0 = domingo), visto desde
// aquí. Se usa el mediodía, que siempre cae en el mismo día en UTC.
export const diaSemanaEnGuadalajara = (dia) => instanteEnGuadalajara(dia, '12:00').getUTCDay();

// De un instante cualquiera a cómo se ve aquí
export const diaDe = (fecha) => new Date(fecha).toLocaleDateString('en-CA', { timeZone: ZONA });
export const horaDe = (fecha) => new Date(fecha).toLocaleTimeString('en-GB', {
  timeZone: ZONA, hour: '2-digit', minute: '2-digit', hour12: false,
});

// "11:00" -> 660  ·  660 -> "11:00"
export const aMinutos = (hhmm) => {
  const [horas, minutos] = String(hhmm).split(':').map(Number);
  return horas * 60 + (minutos || 0);
};
export const aHHMM = (minutos) => {
  const horas = Math.floor(minutos / 60);
  return `${String(horas).padStart(2, '0')}:${String(minutos % 60).padStart(2, '0')}`;
};

// "15:30" de aquí -> "3:30 PM", sin importar la zona del celular
export const hora12EnGuadalajara = (fecha) => {
  const [horas, minutos] = horaDe(fecha).split(':').map(Number);
  const sufijo = horas >= 12 ? 'PM' : 'AM';
  const h12 = horas % 12 === 0 ? 12 : horas % 12;
  return `${h12}:${String(minutos).padStart(2, '0')} ${sufijo}`;
};

// ¿El reloj del celular marca una hora distinta a la de Guadalajara? Sirve
// para avisarle sólo a quien le hace falta.
export const relojDesfasado = () => {
  const ahora = new Date();
  const opciones = { hour: '2-digit', minute: '2-digit', hour12: false };
  return ahora.toLocaleTimeString('en-GB', { ...opciones, timeZone: ZONA })
    !== ahora.toLocaleTimeString('en-GB', opciones);
};
