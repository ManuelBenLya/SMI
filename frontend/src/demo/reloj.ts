/**
 * Utilidades de tiempo de la demo. Las franjas horarias y los ciclos de actividad siguen la
 * hora peninsular, como en el backend (los servidores simulados están en España).
 */

export const SEG = 1000;
export const MIN = 60 * SEG;
export const HORA = 60 * MIN;
export const DIA = 24 * HORA;

const formatoMadrid = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/Madrid',
  hourCycle: 'h23',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
});

const desfases = new Map<number, number>();

/** Milisegundos que la hora peninsular va por delante de UTC en ese momento (1 h o 2 h). */
export function desfaseMadrid(ms: number): number {
  const hora = Math.floor(ms / HORA);
  let desfase = desfases.get(hora);
  if (desfase === undefined) {
    const partes = Object.fromEntries(formatoMadrid.formatToParts(new Date(hora * HORA)).map((p) => [p.type, p.value]));
    const local = Date.UTC(+partes.year, +partes.month - 1, +partes.day, +partes.hour, +partes.minute);
    desfase = local - hora * HORA;
    desfases.set(hora, desfase);
  }
  return desfase;
}

/** Hora del día (con decimales) y si es sábado o domingo, en hora peninsular. */
export function horaMadrid(ms: number): { hora: number; finde: boolean } {
  const local = new Date(ms + desfaseMadrid(ms));
  const dia = local.getUTCDay();
  return { hora: local.getUTCHours() + local.getUTCMinutes() / 60 + local.getUTCSeconds() / 3600, finde: dia === 0 || dia === 6 };
}

/** 0-23: hora de un día laborable; 24-47: hora de un fin de semana (como lineas_base.franja). */
export function franja(ms: number): number {
  const { hora, finde } = horaMadrid(ms);
  return Math.floor(hora) + (finde ? 24 : 0);
}

/** 'los laborables a las 03:00', 'los fines de semana a las 14:00'. */
export function describirFranja(numero: number): string {
  const dias = numero >= 24 ? 'los fines de semana' : 'los laborables';
  return `${dias} a las ${String(numero % 24).padStart(2, '0')}:00`;
}

/** Momento de las `hora` (decimal) en hora peninsular del día que era `dias` días antes de `ancla`. */
export function enMadrid(ancla: number, dias: number, hora: number): number {
  const referencia = ancla - dias * DIA;
  const local = referencia + desfaseMadrid(referencia);
  const objetivoLocal = Math.floor(local / DIA) * DIA + hora * HORA;
  let utc = objetivoLocal - desfaseMadrid(objetivoLocal);
  utc = objetivoLocal - desfaseMadrid(utc);
  return Math.round(utc);
}

/** ¿Es laborable ese día (hora peninsular)? */
export function esLaborable(ms: number): boolean {
  return !horaMadrid(ms).finde;
}

/** 'menos de 1 min', '23 min', '2 h 5 min', '3 d 4 h' (como crud_alerta.texto_duracion). */
export function textoDuracion(desde: number, hasta: number): string {
  let minutos = Math.floor((hasta - desde) / MIN);
  if (minutos < 1) return 'menos de 1 min';
  if (minutos < 60) return `${minutos} min`;
  let horas = Math.floor(minutos / 60);
  minutos %= 60;
  if (horas < 24) return minutos ? `${horas} h ${minutos} min` : `${horas} h`;
  const dias = Math.floor(horas / 24);
  horas %= 24;
  return horas ? `${dias} d ${horas} h` : `${dias} d`;
}

/** Fecha ISO con zona, como la devuelve la API ("2026-12-15T10:20:30+00:00"). */
export const iso = (ms: number) => new Date(ms).toISOString().replace(/\.\d{3}Z$/, '+00:00');
