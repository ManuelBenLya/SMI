/**
 * Métricas simuladas de la demo. Cada valor es una función determinista del servidor y del
 * momento (ciclo diario + ruido suave + picos de los incidentes), así que no hay que guardar
 * lecturas: cualquier rango se calcula al pedirlo y siempre sale igual.
 */
import type { Disco, Metrica } from '@/services/tipos';
import { DIA, HORA, MIN, SEG, horaMadrid, iso } from './reloj';

export type MetricaSimulada = 'cpu' | 'ram' | 'red';

interface Nivel {
  base: number;
  amplitud: number; // cuánto sube en las horas de más actividad
  ruido: number;
}

export interface PerfilDisco {
  device: string;
  totalGb: number;
  usadoGb: number; // en el momento ancla
  gbDia?: number; // crecimiento diario
  logsGbDia?: number; // registros que crecen durante el día y se rotan a medianoche
  os_gb?: number;
  db_gb?: number;
  logs_gb?: number;
}

export interface Perfil {
  semilla: number;
  /** oficina: horario laboral; noche: tareas por lotes de madrugada; plana: casi constante. */
  forma: 'oficina' | 'noche' | 'plana';
  cpu: Nivel;
  ram: Nivel;
  red: Nivel;
  ramTotalMb: number;
  /** Subida de CPU en los dos primeros minutos de cada hora (tareas de cron). */
  cron?: number;
  /** Tarea de todas las noches (horas peninsulares) que sube la CPU hasta `cpu`: una copia de seguridad, por ejemplo. */
  tareaDiaria?: { desde: number; hasta: number; cpu: number };
  discos: PerfilDisco[]; // el primero es el principal (/ o C:\)
}

/** Un incidente: durante [inicio, fin] la métrica sube hasta `objetivo` (con rampas de 1 min). */
export interface Pico {
  metrica: MetricaSimulada;
  inicio: number;
  fin: number;
  objetivo: number;
}

export interface Simulado {
  id: string;
  /** Momento de referencia del escenario (cuando se entró en la demo). */
  ancla: number;
  perfil: Perfil;
  picos: Pico[];
  /** Primera lectura; null si el agente aún no se ha conectado. */
  desde: number | null;
  /** Última lectura si el agente se ha desconectado. */
  hasta: number | null;
  /** Cortes ya terminados: [inicio, fin). */
  cortes: [number, number][];
}

// -------------------------------------------------------------------
// Ruido determinista
// -------------------------------------------------------------------
function azar(a: number, b: number): number {
  let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b | 0, 0xc2b2ae35);
  h ^= h >>> 16;
  h = Math.imul(h, 0x7feb352d);
  h ^= h >>> 15;
  h = Math.imul(h, 0x846ca68b);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/** Número pseudoaleatorio en [0, 1) a partir de una semilla y un índice. */
export const aleatorio = azar;

function ruidoSuave(semilla: number, t: number, periodo: number): number {
  const x = t / periodo;
  const i = Math.floor(x);
  const f = x - i;
  const s = f * f * (3 - 2 * f);
  const a = azar(semilla, i);
  const b = azar(semilla, i + 1);
  return (a + (b - a) * s) * 2 - 1;
}

// Varias escalas: tendencia de horas, oscilaciones de minutos y el temblor de cada lectura
const OCTAVAS: [number, number][] = [[6 * HORA, 0.35], [45 * MIN, 0.3], [5 * MIN, 0.22], [20 * SEG, 0.13]];

/** Ruido en [-1, 1]; las escalas más cortas que la ventana se atenúan (su media tiende a 0). */
function ruido(semilla: number, t: number, ventana: number): number {
  let total = 0;
  OCTAVAS.forEach(([periodo, peso], k) => {
    const atenuacion = ventana <= periodo / 2 ? 1 : periodo / 2 / ventana;
    total += peso * atenuacion * ruidoSuave(semilla + k * 7919, t, periodo);
  });
  return total;
}

// -------------------------------------------------------------------
// Ciclo diario
// -------------------------------------------------------------------
type Tabla = [number, number][];

const CICLOS: Record<Perfil['forma'], { laborable: Tabla; finde: Tabla }> = {
  oficina: {
    laborable: [[0, 0.06], [6.5, 0.06], [8, 0.35], [9.5, 0.8], [11, 1], [13.5, 0.9], [14.5, 0.6], [16, 0.92], [18, 0.8], [20, 0.4], [22, 0.15], [24, 0.06]],
    finde: [[0, 0.05], [9, 0.06], [12, 0.22], [18, 0.2], [22, 0.08], [24, 0.05]],
  },
  noche: {
    laborable: [[0, 0.25], [1, 0.9], [3.5, 1], [4.5, 0.3], [9, 0.35], [13, 0.45], [18, 0.4], [24, 0.25]],
    finde: [[0, 0.2], [1, 0.75], [3.5, 0.8], [4.5, 0.2], [24, 0.2]],
  },
  plana: {
    laborable: [[0, 0.35], [8, 0.45], [12, 0.6], [17, 0.5], [24, 0.35]],
    finde: [[0, 0.3], [24, 0.35]],
  },
};

function interpolar(tabla: Tabla, x: number): number {
  for (let i = 1; i < tabla.length; i++) {
    const [x1, y1] = tabla[i];
    if (x <= x1) {
      const [x0, y0] = tabla[i - 1];
      return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0 || 1);
    }
  }
  return tabla[tabla.length - 1][1];
}

const DESPLAZAMIENTO: Record<MetricaSimulada, number> = { cpu: 0, ram: 31, red: 67 };
const RAMPA = MIN;

/** Valor de una métrica en el momento t, como media de una ventana de `ventana` ms. */
export function valor(sim: Simulado, metrica: MetricaSimulada, t: number, ventana = 5 * SEG): number {
  const { perfil } = sim;
  const nivel = perfil[metrica];
  const { hora, finde } = horaMadrid(t);
  const ciclo = CICLOS[perfil.forma][finde ? 'finde' : 'laborable'];
  let v = nivel.base + nivel.amplitud * interpolar(ciclo, hora) + nivel.ruido * ruido(perfil.semilla + DESPLAZAMIENTO[metrica], t, ventana);

  if (metrica === 'cpu' && perfil.cron) {
    const minuto = (t / MIN) % 60;
    if (minuto < 2) v += perfil.cron * Math.min(1, (2 * MIN) / Math.max(ventana, 2 * MIN));
  }

  if (metrica === 'cpu' && perfil.tareaDiaria) {
    const { desde, hasta, cpu } = perfil.tareaDiaria;
    // Minutos dentro de la tarea (negativo fuera), con rampas de un par de minutos al empezar y al acabar
    const dentro = Math.min(hora - desde, hasta - hora) * 60;
    const peso = Math.min(1, Math.max(0, (dentro + 1) / 2));
    if (peso > 0) v += peso * (Math.max(v, cpu + 0.5 * nivel.ruido * ruido(perfil.semilla + 211, t, ventana)) - v);
  }

  for (const pico of sim.picos) {
    if (pico.metrica !== metrica || t < pico.inicio - RAMPA || t > pico.fin + RAMPA) continue;
    const peso = t < pico.inicio ? 1 - (pico.inicio - t) / RAMPA : t > pico.fin ? 1 - (t - pico.fin) / RAMPA : 1;
    const objetivo = pico.objetivo * (1 + 0.04 * ruidoSuave(perfil.semilla + 401, t, 40 * SEG));
    v += peso * (Math.max(v, objetivo) - v);
  }

  return metrica === 'red' ? Math.max(1, v) : Math.min(100, Math.max(0.3, v));
}

// -------------------------------------------------------------------
// Discos
// -------------------------------------------------------------------
const r2 = (x: number) => Math.round(x * 100) / 100;

export function discos(sim: Simulado, t: number): Disco[] {
  const dias = (t - sim.ancla) / DIA;
  const { hora } = horaMadrid(t);
  return sim.perfil.discos.map((d, i) => {
    const logsHoy = (d.logsGbDia ?? 0) * (hora / 24);
    const usado = d.usadoGb + (d.gbDia ?? 0) * dias + logsHoy;
    const pct = Math.min(99.9, Math.max(1, (usado / d.totalGb) * 100));
    const disco: Disco = { device: d.device, usage_pct: r2(pct), free_gb: r2(d.totalGb * (1 - pct / 100)) };
    if (i === 0) {
      disco.os_gb = d.os_gb ?? 0;
      disco.logs_gb = r2((d.logs_gb ?? 0) + logsHoy);
      disco.db_gb = r2(Math.max(0, (d.db_gb ?? 0) + (d.db_gb ? (d.gbDia ?? 0) * dias : 0)));
    } else {
      disco.os_gb = 0;
      disco.logs_gb = 0;
      disco.db_gb = 0;
    }
    return disco;
  });
}

// -------------------------------------------------------------------
// Lecturas
// -------------------------------------------------------------------
export function hayDatos(sim: Simulado, t: number): boolean {
  if (sim.desde === null || t < sim.desde) return false;
  if (sim.hasta !== null && t > sim.hasta) return false;
  return !sim.cortes.some(([a, b]) => t >= a && t < b);
}

/** Última lectura enviada hasta `ahora` (el agente envía una cada 5 s), o null si no hay. */
export function ultimaLectura(sim: Simulado, ahora: number): Metrica | null {
  if (sim.desde === null || ahora < sim.desde) return null;
  let t = sim.hasta !== null && sim.hasta < ahora ? sim.hasta : ahora - 1500 - (azar(sim.perfil.semilla, 3) * 3000);
  t = Math.floor(t / 1000) * 1000;
  for (const [a, b] of sim.cortes) if (t >= a && t < b) t = a - 5 * SEG;
  return lectura(sim, t);
}

export function lectura(sim: Simulado, t: number): Metrica {
  const lista = discos(sim, t);
  const principal = lista[0];
  const ramPct = valor(sim, 'ram', t);
  return {
    servidor_id: sim.id,
    tiempo: iso(t),
    cpu_usage_pct: r2(valor(sim, 'cpu', t)),
    ram_usage_mb: r2((ramPct * sim.perfil.ramTotalMb) / 100),
    ram_total_mb: sim.perfil.ramTotalMb,
    ram_usage_pct: r2(ramPct),
    disk_usage_pct: principal?.usage_pct ?? 0,
    disk_os_gb: principal?.os_gb ?? 0,
    disk_db_gb: principal?.db_gb ?? 0,
    disk_logs_gb: principal?.logs_gb ?? 0,
    disk_free_gb: principal?.free_gb ?? 0,
    network_latency_ms: Math.round(valor(sim, 'red', t) * 10) / 10,
    discos_json: lista,
  };
}

// -------------------------------------------------------------------
// Series agregadas (como crud_metrica.serie_desde)
// -------------------------------------------------------------------
export interface Agregado {
  cpu: number;
  ram: number;
  ramMb: number;
  disco: number;
  red: number;
  muestras: number;
}

const cacheIntervalos = new Map<string, Agregado | null>();

/** Medias de un servidor en [desde, hasta), o null si no envió nada en ese tiempo. */
export function mediaIntervalo(sim: Simulado, desde: number, hasta: number, completo: boolean): Agregado | null {
  const clave = `${sim.id}|${sim.ancla}|${desde}|${hasta}`;
  if (completo && cacheIntervalos.has(clave)) return cacheIntervalos.get(clave) ?? null;

  const n = Math.min(8, Math.max(1, Math.round((hasta - desde) / (2.5 * MIN))));
  const paso = (hasta - desde) / n;
  let suma: Agregado = { cpu: 0, ram: 0, ramMb: 0, disco: 0, red: 0, muestras: 0 };
  let validas = 0;
  for (let i = 0; i < n; i++) {
    const t = desde + paso * (i + 0.5);
    if (!hayDatos(sim, t)) continue;
    validas++;
    const ram = valor(sim, 'ram', t, paso);
    suma = {
      cpu: suma.cpu + valor(sim, 'cpu', t, paso),
      ram: suma.ram + ram,
      ramMb: suma.ramMb + (ram * sim.perfil.ramTotalMb) / 100,
      disco: suma.disco + (discos(sim, t)[0]?.usage_pct ?? 0),
      red: suma.red + valor(sim, 'red', t, paso),
      muestras: 0,
    };
  }
  const resultado = validas === 0 ? null : {
    cpu: suma.cpu / validas,
    ram: suma.ram / validas,
    ramMb: suma.ramMb / validas,
    disco: suma.disco / validas,
    red: suma.red / validas,
    muestras: Math.max(1, Math.round(((hasta - desde) / (5 * SEG)) * (validas / n))),
  };
  if (completo) {
    if (cacheIntervalos.size > 50000) cacheIntervalos.clear();
    cacheIntervalos.set(clave, resultado);
  }
  return resultado;
}

// -------------------------------------------------------------------
// Líneas base (como lineas_base.calcular_banda)
// -------------------------------------------------------------------
export const MUESTRAS_MINIMAS = 30;
export const DIAS_MINIMOS = 5;
const DIAS_HISTORIAL = 28;
const DISPERSION_IRREGULAR: Record<MetricaSimulada, number> = { cpu: 50, ram: 50, red: 300 };
export const MARGEN_MINIMO: Record<MetricaSimulada, number> = { cpu: 10, ram: 10, red: 50 };
export const FACTOR_SENSIBILIDAD: Record<string, number> = { alta: 0.5, media: 1, baja: 2 };

export interface Banda {
  q05: number;
  q50: number;
  q95: number;
  muestras: number;
  dias: number;
  estado: 'aprendiendo' | 'irregular' | 'lista';
}

/** statistics.quantiles(valores, n=20, method="inclusive") de Python. */
function veintiles(valores: number[]): number[] {
  const datos = [...valores].sort((a, b) => a - b);
  const m = datos.length - 1;
  const cortes: number[] = [];
  for (let i = 1; i < 20; i++) {
    const j = Math.floor((i * m) / 20);
    const delta = i * m - j * 20;
    cortes.push(j + 1 < datos.length ? (datos[j] * (20 - delta) + datos[j + 1] * delta) / 20 : datos[j]);
  }
  return cortes;
}

const cacheBandas = new Map<string, Banda>();

/** Lo normal de una métrica en una franja, con las medias de 10 min de las últimas 4 semanas. */
export function banda(sim: Simulado, metrica: MetricaSimulada, numero: number, calculadaEn: number): Banda {
  const clave = `${sim.id}|${sim.ancla}|${metrica}|${numero}|${Math.floor(calculadaEn / HORA)}`;
  const guardada = cacheBandas.get(clave);
  if (guardada) return guardada;

  const valores: number[] = [];
  let dias = 0;
  const hora = numero % 24;
  for (let d = 0; d <= DIAS_HISTORIAL; d++) {
    const dia = calculadaEn - d * DIA;
    if ((numero >= 24) !== horaMadrid(dia).finde) continue;
    // Inicio de esa hora en ese día: se busca desplazando desde el momento de referencia
    const { hora: horaRef } = horaMadrid(dia);
    const inicio = Math.round((dia - (horaRef - hora) * HORA) / MIN) * MIN;
    let muestrasDia = 0;
    for (let k = 0; k < 6; k++) {
      const a = inicio + k * 10 * MIN;
      if (a + 10 * MIN > calculadaEn || a < calculadaEn - DIAS_HISTORIAL * DIA) continue;
      const media = mediaIntervalo(sim, a, a + 10 * MIN, true);
      if (!media) continue;
      valores.push(metrica === 'cpu' ? media.cpu : metrica === 'ram' ? media.ram : media.red);
      muestrasDia++;
    }
    if (muestrasDia > 0) dias++;
  }

  let q05 = 0, q50 = 0, q95 = 0;
  if (valores.length >= 2) {
    const cortes = veintiles(valores);
    [q05, q50, q95] = [cortes[0], cortes[9], cortes[18]];
  } else if (valores.length === 1) {
    q05 = q50 = q95 = valores[0];
  }
  const estado: Banda['estado'] = valores.length < MUESTRAS_MINIMAS || dias < DIAS_MINIMOS
    ? 'aprendiendo'
    : q95 - q05 > DISPERSION_IRREGULAR[metrica] ? 'irregular' : 'lista';
  const resultado = { q05: r2(q05), q50: r2(q50), q95: r2(q95), muestras: valores.length, dias, estado };
  cacheBandas.set(clave, resultado);
  return resultado;
}

/** Por encima de esto, el valor es inusual para la franja (lineas_base.limite_normal). */
export function limiteNormal(metrica: MetricaSimulada, b: Banda, sensibilidad: string): number {
  const factor = FACTOR_SENSIBILIDAD[sensibilidad] ?? 1;
  return r2(b.q95 + Math.max(factor * (b.q95 - b.q50), MARGEN_MINIMO[metrica]));
}
