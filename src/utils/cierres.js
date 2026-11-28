// Días en los que la barbería no toma citas (vacaciones, puentes, cierres).
// Las fechas viajan como texto "AAAA-MM-DD", así que compararlas es directo.
import { fechaLarga } from './catalogo';

// Hoy en Guadalajara, para no depender de la zona horaria del celular
export const hoyEnGuadalajara = () => new Date().toLocaleDateString('en-CA', {
  timeZone: 'America/Mexico_City',
});

// El cierre que cubre ese día, o null
export const cierreDelDia = (cierres, dia) => (cierres || []).find(
  (c) => c.desde <= dia && dia <= c.hasta,
) || null;

// "2026-12-24" -> "24 de diciembre"
export const diaLegible = (dia) => fechaLarga(`${dia}T12:00:00-06:00`);

// "del 24 de diciembre al 2 de enero", o "el 24 de diciembre" si es un solo día
export const rangoLegible = (cierre) => (
  cierre.desde === cierre.hasta
    ? `el ${diaLegible(cierre.desde)}`
    : `del ${diaLegible(cierre.desde)} al ${diaLegible(cierre.hasta)}`
);

export const diasQueDura = (cierre) => Math.round(
  (new Date(`${cierre.hasta}T12:00:00Z`) - new Date(`${cierre.desde}T12:00:00Z`)) / 86400000,
) + 1;
