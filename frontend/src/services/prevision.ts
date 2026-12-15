import type { PuntoSerie } from './tipos';

const DIA_MS = 24 * 60 * 60 * 1000;

/** Datos mínimos para fiarse de la tendencia: lecturas que abarquen al menos 2 días. */
export const DIAS_MINIMOS_TENDENCIA = 2;

/** Por debajo de este crecimiento (puntos de % al día) el disco se considera estable. */
const CRECIMIENTO_MINIMO = 0.05;

export type Tendencia =
  | { tipo: 'pocos-datos' }
  | { tipo: 'estable'; actual: number }
  | { tipo: 'crece'; actual: number; porDia: number };

/**
 * Tendencia del uso de disco con la recta de mínimos cuadrados de la serie (la de 7 días,
 * con medias de 1 h): cuántos puntos de % crece al día.
 */
export function tendenciaDisco(puntos: PuntoSerie[]): Tendencia {
  const datos = puntos.flatMap((p) => (p.disk_usage_pct === null ? [] : [[new Date(p.tiempo).getTime() / DIA_MS, p.disk_usage_pct]]));
  if (datos.length < 12 || datos[datos.length - 1][0] - datos[0][0] < DIAS_MINIMOS_TENDENCIA) return { tipo: 'pocos-datos' };

  const n = datos.length;
  const mx = datos.reduce((s, [x]) => s + x, 0) / n;
  const my = datos.reduce((s, [, y]) => s + y, 0) / n;
  const sxy = datos.reduce((s, [x, y]) => s + (x - mx) * (y - my), 0);
  const sxx = datos.reduce((s, [x]) => s + (x - mx) ** 2, 0);
  const porDia = sxx === 0 ? 0 : sxy / sxx;
  const actual = datos[n - 1][1];

  return porDia < CRECIMIENTO_MINIMO ? { tipo: 'estable', actual } : { tipo: 'crece', actual, porDia };
}

/** Días hasta llegar a `limite` al ritmo actual (0 si ya lo supera; null si no crece). */
export function diasHasta(tendencia: Tendencia, limite: number): number | null {
  if (tendencia.tipo !== 'crece') return null;
  return Math.max(0, (limite - tendencia.actual) / tendencia.porDia);
}

/** "hoy", "~1 día", "~6 días", "~3 meses", "más de un año". */
export function textoDias(dias: number): string {
  if (dias < 1) return 'menos de un día';
  if (dias > 365) return 'más de un año';
  if (dias >= 60) return `~${Math.round(dias / 30)} meses`;
  const redondeo = Math.round(dias);
  return `~${redondeo} ${redondeo === 1 ? 'día' : 'días'}`;
}

/** Tono según la urgencia: menos de una semana es crítico; menos de un mes, aviso. */
export const tonoDias = (dias: number | null) =>
  dias === null ? 'text-light' : dias < 7 ? 'text-danger' : dias < 30 ? 'text-warn' : 'text-text';
