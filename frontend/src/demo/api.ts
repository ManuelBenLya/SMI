/**
 * API simulada de la demo: responde en el navegador a las mismas rutas que el backend real,
 * con el escenario de escenario.ts. No hace ninguna petición a Render ni a la base de datos.
 * Los cambios se guardan en memoria: duran mientras no se recargue la página.
 */
import { AxiosError, AxiosHeaders, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios';

import type { AccionServicio, Origen, Rol } from '@/services/tipos';
import {
  EMPRESA, IP_VISITANTE, REGLAS_POR_DEFECTO, SMTP_INICIAL, USUARIO_DEMO, crearEscenario, etiquetaServicio, mensajeServicio,
  type AccionDemo, type AlertaDemo, type AuditoriaDemo, type ComprobacionDemo, type Escenario, type Reglas, type ServicioDemo,
  type ServidorDemo, type UsuarioDemo, type VigiladoDemo,
} from './escenario';
import {
  DIAS_MINIMOS, MUESTRAS_MINIMAS, aleatorio, banda, limiteNormal, mediaIntervalo, ultimaLectura, type Banda, type MetricaSimulada,
} from './generador';
import { HORA, MIN, SEG, describirFranja, franja, iso, textoDuracion } from './reloj';

// -------------------------------------------------------------------
// Estado
// -------------------------------------------------------------------
interface Estado extends Escenario {
  smtp: typeof SMTP_INICIAL;
  /** Momento del último cambio de servicios de cada servidor (el agente lo informa enseguida). */
  ultimoInforme: Map<string, number>;
  /** Réplicas que tenía un workload de Kubernetes antes de pararlo. */
  replicasPrevias: Map<string, number>;
}

let estado: Estado | null = null;

function obtenerEstado(): Estado {
  if (!estado) {
    estado = { ...crearEscenario(Date.now()), smtp: { ...SMTP_INICIAL }, ultimoInforme: new Map(), replicasPrevias: new Map() };
  }
  return estado;
}

/** Vuelve a empezar la demo (al entrar de nuevo desde el login). */
export function reiniciarDemo() {
  estado = null;
}

const RUTA_INFORMES = '/demo/informes';
const NOMBRES_INICIALES = new Map<string, string>();

// -------------------------------------------------------------------
// Errores con la forma de FastAPI
// -------------------------------------------------------------------
class ErrorApi extends Error {
  constructor(public status: number, public detalle: unknown) {
    super(typeof detalle === 'string' ? detalle : 'Error de validación');
  }
}
const error = (status: number, detalle: string) => new ErrorApi(status, detalle);
const validacion = (...mensajes: string[]) => new ErrorApi(422, mensajes.map((msg) => ({ type: 'value_error', loc: ['body'], msg })));
const noEncontrado = (detalle = 'Servidor no encontrado o sin acceso.') => error(404, detalle);

// -------------------------------------------------------------------
// Utilidades
// -------------------------------------------------------------------
const r2 = (x: number) => Math.round(x * 100) / 100;
const fecha = (ms: number | null | undefined) => (ms === null || ms === undefined ? null : iso(ms));

function uuid(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  const hex = Array.from({ length: 32 }, () => Math.floor(Math.random() * 16).toString(16)).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20)}`;
}

function tokenAleatorio(): string {
  const letras = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  return Array.from({ length: 43 }, () => letras[Math.floor(Math.random() * letras.length)]).join('');
}

interface Contexto {
  e: Estado;
  ahora: number;
  usuario: UsuarioDemo;
  params: Record<string, unknown>;
  cuerpo: Record<string, unknown>;
}

const esAdmin = (u: UsuarioDemo) => u.rol === 'admin';
function exigirAdmin(c: Contexto) {
  if (!esAdmin(c.usuario)) throw error(403, 'Se requieren permisos de administrador.');
}

function visibles(c: Contexto): ServidorDemo[] {
  const lista = esAdmin(c.usuario) ? c.e.servidores : c.e.servidores.filter((s) => s.acceso.includes(c.usuario.id));
  return [...lista].sort((a, b) => a.nombre.localeCompare(b.nombre));
}

function servidorPermitido(c: Contexto, id: string): ServidorDemo {
  const srv = visibles(c).find((s) => s.id === id);
  if (!srv) throw noEncontrado();
  return srv;
}

function servidorAdmin(c: Contexto, id: string): ServidorDemo {
  exigirAdmin(c);
  const srv = c.e.servidores.find((s) => s.id === id);
  if (!srv) throw noEncontrado('Servidor no encontrado.');
  return srv;
}

function auditar(c: Contexto, accion: string, detalle: string, extra: Partial<AuditoriaDemo> = {}) {
  const id = (c.e.auditoria.at(-1)?.id ?? 0) + 1;
  c.e.auditoria.push({
    id, momento: c.ahora, usuario_email: c.usuario.email, accion, detalle: detalle.slice(0, 500), objetivo_tipo: null,
    objetivo_id: null, objetivo_nombre: null, cambios: null, ip: IP_VISITANTE, ...extra,
  });
}

const deServidor = (srv: ServidorDemo) => ({ objetivo_tipo: 'servidor', objetivo_id: srv.id, objetivo_nombre: srv.nombre });
const deUsuario = (u: UsuarioDemo) => ({ objetivo_tipo: 'usuario', objetivo_id: u.id, objetivo_nombre: u.email });

// -------------------------------------------------------------------
// Servidores: estado y respuesta
// -------------------------------------------------------------------
const SEGUNDOS_PARA_OFFLINE = 30;

function online(srv: ServidorDemo, ahora: number): boolean {
  const ultima = ultimaLectura(srv.sim, ahora);
  return ultima !== null && ahora - Date.parse(ultima.tiempo) <= SEGUNDOS_PARA_OFFLINE * SEG;
}

function respuestaServidor(c: Contexto, srv: ServidorDemo) {
  if (srv.ip_direccion === 'Pendiente de conexión' && srv.sim.desde !== null && c.ahora >= srv.sim.desde) {
    srv.ip_direccion = `10.0.9.${10 + Math.floor(aleatorio(srv.sim.perfil.semilla, 5) * 200)}`;
  }
  return {
    id: srv.id,
    nombre: srv.nombre,
    ip_direccion: srv.ip_direccion,
    estado: online(srv, c.ahora) ? 'Online' : 'Offline',
    umbral_cpu: srv.umbral_cpu, umbral_ram: srv.umbral_ram, umbral_disco: srv.umbral_disco, umbral_red: srv.umbral_red,
    aviso_cpu: srv.aviso_cpu, aviso_ram: srv.aviso_ram, aviso_disco: srv.aviso_disco, aviso_red: srv.aviso_red,
    alerta_duracion_min: srv.alerta_duracion_min,
    alerta_desconexion: srv.alerta_desconexion,
    silenciado_hasta: fecha(srv.silenciado_hasta),
    anomalias_activas: srv.anomalias_activas,
    sensibilidad: srv.sensibilidad,
    usuarios_con_acceso: c.e.usuarios
      .filter((u) => srv.acceso.includes(u.id))
      .sort((a, b) => a.email.localeCompare(b.email))
      .map(({ id, email, rol }) => ({ id, email, rol })),
  };
}

// -------------------------------------------------------------------
// Avance del tiempo: acciones en curso y alertas que se resuelven solas
// -------------------------------------------------------------------
const CADUCIDAD_PENDIENTE = 2 * MIN;
const ACTIVO_PARA_RESOLVER = 2 * MIN;
const VERBO: Record<AccionServicio, string> = { reiniciar: 'restart', parar: 'stop', arrancar: 'start' };

function servicioDe(e: Estado, servidorId: string, origen: Origen, nombre: string): ServicioDemo | undefined {
  return e.servicios.get(servidorId)?.find((s) => s.origen === origen && s.nombre === nombre);
}

function alertaActiva(e: Estado, servidorId: string, clave: string, ahora: number): AlertaDemo | undefined {
  return e.alertas.find((a) => a.servidor_id === servidorId && a.clave === clave && a.visible <= ahora && a.resuelta_en === null);
}

function nuevaAlerta(e: Estado, datos: Omit<AlertaDemo, 'id'>) {
  e.alertas.push({ ...datos, id: (e.alertas.reduce((m, a) => Math.max(m, a.id), 0)) + 1 });
}

/** Lo que pasa en el servidor cuando el agente ejecuta la acción. Devuelve el resultado. */
function ejecutarAccion(e: Estado, accion: AccionDemo, momento: number): string {
  const srv = e.servidores.find((s) => s.id === accion.servidor_id);
  const servicio = servicioDe(e, accion.servidor_id, accion.origen, accion.nombre);
  if (!srv || !servicio) return 'el servicio ya no existe';
  const antes = servicio.estado;
  const detalle = { ...(servicio.detalle ?? {}) };
  let resultado: string;

  if (servicio.origen === 'kubernetes') {
    const clave = `${srv.id}|${servicio.nombre}`;
    const deseadas = Number(detalle.deseadas ?? 0);
    if (accion.accion === 'parar') {
      if (deseadas === 0) {
        resultado = 'ya estaba parado (0 réplicas)';
      } else {
        e.replicasPrevias.set(clave, deseadas);
        Object.assign(detalle, { listas: 0, deseadas: 0 });
        servicio.estado = 'detenido';
        resultado = `escalado a 0 réplicas (tenía ${deseadas})`;
      }
    } else if (accion.accion === 'arrancar' && deseadas === 0) {
      const replicas = e.replicasPrevias.get(clave) ?? 1;
      Object.assign(detalle, { listas: replicas, deseadas: replicas });
      delete detalle.motivo;
      servicio.estado = 'activo';
      resultado = `escalado a ${replicas} ${replicas === 1 ? 'réplica' : 'réplicas'}`;
    } else if (accion.accion === 'arrancar') {
      resultado = `ya estaba en marcha (${deseadas} réplicas)`;
    } else {
      Object.assign(detalle, { listas: deseadas });
      delete detalle.motivo;
      servicio.estado = deseadas > 0 ? 'activo' : servicio.estado;
      resultado = 'rollout restart lanzado: los pods se renuevan poco a poco';
    }
  } else if (servicio.origen === 'docker') {
    const total = Number(detalle.total ?? 1);
    if (accion.accion === 'parar') {
      Object.assign(detalle, { en_marcha: 0, codigo_salida: 0 });
      delete detalle.salud;
      delete detalle.motivo;
      servicio.estado = 'detenido';
    } else {
      Object.assign(detalle, { en_marcha: total });
      delete detalle.codigo_salida;
      delete detalle.motivo;
      if ('salud' in detalle || antes === 'degradado') detalle.salud = 'healthy';
      servicio.estado = 'activo';
    }
    resultado = `docker ${VERBO[accion.accion]}: ${total} ${total === 1 ? 'contenedor' : 'contenedores'}`;
  } else {
    servicio.estado = accion.accion === 'parar' ? 'detenido' : 'activo';
    resultado = `systemctl ${VERBO[accion.accion]} ${servicio.nombre}.service: correcto`;
  }
  servicio.detalle = detalle;

  const vigilado = e.vigilados.find((v) => v.servidor_id === srv.id && v.origen === servicio.origen && v.nombre === servicio.nombre);
  if (vigilado && servicio.estado !== antes) vigilado.cambio_estado = momento;
  e.ultimoInforme.set(srv.id, momento);

  // Vuelve a funcionar: su alerta se resuelve cuando lleva un rato activo
  const activa = alertaActiva(e, srv.id, `servicio:${servicio.origen}:${servicio.nombre}`, momento);
  if (activa) activa.finProgramado = servicio.estado === 'activo' ? momento + ACTIVO_PARA_RESOLVER : null;
  // Parado desde el panel: no es una alerta (lo ha hecho un administrador a propósito)
  return resultado;
}

function avanzar(e: Estado, ahora: number) {
  for (const accion of e.acciones) {
    if (accion.estado !== 'pendiente' && accion.estado !== 'enviada') continue;
    const srv = e.servidores.find((s) => s.id === accion.servidor_id);
    if (!srv) continue;
    // El agente recoge las órdenes con su siguiente lectura (cada 5 s) y responde unos segundos después
    const recogida = accion.creada + 2500 + Math.floor(aleatorio(accion.id, 1) * 2500);
    const conectado = online(srv, recogida);
    if (accion.estado === 'pendiente') {
      if (!conectado || ahora < recogida) {
        if (ahora - accion.creada > CADUCIDAD_PENDIENTE) {
          Object.assign(accion, { estado: 'caducada', resultado: 'El agente no la recogió a tiempo (¿está desconectado?).', terminada: accion.creada + CADUCIDAD_PENDIENTE });
        }
        continue;
      }
      accion.estado = 'enviada';
      accion.enviada = recogida;
    }
    const fin = (accion.enviada ?? recogida) + 3000 + Math.floor(aleatorio(accion.id, 2) * 2500);
    if (ahora >= fin) {
      accion.resultado = ejecutarAccion(e, accion, fin);
      accion.estado = 'completada';
      accion.terminada = fin;
    }
  }

  for (const alerta of e.alertas) {
    if (alerta.resuelta_en === null && alerta.finProgramado !== null && ahora >= alerta.finProgramado && alerta.visible <= alerta.finProgramado) {
      alerta.resuelta_en = alerta.finProgramado;
      alerta.resolucion = 'automatica';
    }
  }
}

// -------------------------------------------------------------------
// Alertas
// -------------------------------------------------------------------
function respuestaAlerta(e: Estado, a: AlertaDemo, ahora: number) {
  const srv = e.servidores.find((s) => s.id === a.servidor_id);
  const silenciada = a.silenciada || Boolean(a.visible > e.ancla && srv?.silenciado_hasta && srv.silenciado_hasta > a.visible);
  return {
    id: a.id,
    servidor_id: a.servidor_id,
    servidor_nombre: srv?.nombre ?? '?',
    clave: a.clave,
    tipo: a.tipo,
    gravedad: a.gravedad,
    estado: a.resuelta_en === null ? 'activa' : 'resuelta',
    mensaje: a.mensaje,
    valor: a.valor,
    limite: a.limite,
    tiempo: iso(a.tiempo),
    ultima_vez: iso(a.resuelta_en ?? Math.floor(ahora / (5 * SEG)) * 5 * SEG),
    resuelta_en: fecha(a.resuelta_en),
    resolucion: a.resolucion,
    reconocida_por: a.reconocida_por,
    reconocida_en: fecha(a.reconocida_en),
    silenciada,
  };
}

function listarAlertas(c: Contexto, filtro: string, limite: number) {
  const ids = new Set(visibles(c).map((s) => s.id));
  let lista = c.e.alertas.filter((a) => ids.has(a.servidor_id) && a.visible <= c.ahora);
  if (filtro === 'activas' || filtro === 'pendientes') lista = lista.filter((a) => a.resuelta_en === null);
  else if (filtro === 'resueltas') lista = lista.filter((a) => a.resuelta_en !== null);
  lista.sort((a, b) => b.tiempo - a.tiempo || b.id - a.id);
  if (filtro === 'activas' || filtro === 'pendientes') {
    lista.sort((a, b) => (a.gravedad === 'critico' ? 0 : 1) - (b.gravedad === 'critico' ? 0 : 1));
  }
  return lista.slice(0, limite).map((a) => respuestaAlerta(c.e, a, c.ahora));
}

function alertaVisible(c: Contexto, id: number): AlertaDemo {
  const alerta = c.e.alertas.find((a) => a.id === id && a.visible <= c.ahora);
  if (!alerta) throw error(404, 'Alerta no encontrada');
  if (!visibles(c).some((s) => s.id === alerta.servidor_id)) throw error(403, 'No tienes permisos sobre esta alerta');
  return alerta;
}

const describirAlerta = (a: AlertaDemo) => `«${a.mensaje}» (alerta n.º ${a.id})`;

function objetivoDeAlerta(e: Estado, a: AlertaDemo) {
  const srv = e.servidores.find((s) => s.id === a.servidor_id);
  return { objetivo_tipo: 'servidor', objetivo_id: a.servidor_id, objetivo_nombre: srv?.nombre ?? null };
}

function resolverSinVigilancia(e: Estado, servidorId: string, clave: string, ahora: number) {
  const activa = alertaActiva(e, servidorId, clave, ahora);
  if (activa) Object.assign(activa, { resuelta_en: ahora, resolucion: 'sin_vigilancia', finProgramado: null });
  // Las que aún no se han abierto (programadas para más tarde) ya no se abrirán
  e.alertas = e.alertas.filter((a) => !(a.servidor_id === servidorId && a.clave === clave && a.visible > ahora));
}

// -------------------------------------------------------------------
// Métricas
// -------------------------------------------------------------------
const RANGOS: Record<string, [number, number]> = { '15m': [15 * MIN, 10], '1h': [HORA, 30], '24h': [24 * HORA, 600], '7d': [7 * 24 * HORA, 3600] };
const METRICAS_DINAMICAS: MetricaSimulada[] = ['cpu', 'ram', 'red'];

function bandaEfectiva(srv: ServidorDemo, metrica: MetricaSimulada, numero: number, calculadaEn: number) {
  const b = banda(srv.sim, metrica, numero, calculadaEn);
  const limite = limiteNormal(metrica, b, srv.sensibilidad);
  const estadoBanda: Banda['estado'] | 'cubierta' = b.estado === 'lista' && limite >= srv[`aviso_${metrica}`] ? 'cubierta' : b.estado;
  return { b, limite, estado: estadoBanda };
}

function serie(c: Contexto) {
  const rango = String(c.params.rango ?? '1h');
  if (!(rango in RANGOS)) throw validacion("String should match pattern '^(15m|1h|24h|7d)$'");
  const [duracion, segundos] = RANGOS[rango];
  const servidorId = c.params.servidor_id ? String(c.params.servidor_id) : null;
  const servidores = servidorId ? [servidorPermitido(c, servidorId)] : visibles(c);
  const paso = segundos * SEG;
  const desde = c.ahora - duracion;
  const calculadaEn = Math.floor(c.ahora / HORA) * HORA;
  const puntos = [];

  for (let inicio = Math.floor(desde / paso) * paso; inicio <= c.ahora; inicio += paso) {
    const a = Math.max(inicio, desde);
    const b = Math.min(inicio + paso, c.ahora);
    if (b <= a) continue;
    const medias = servidores
      .map((s) => mediaIntervalo(s.sim, a, b, inicio + paso <= c.ahora && a === inicio))
      .filter((m): m is NonNullable<typeof m> => m !== null);
    if (medias.length === 0) continue;
    const media = (f: (m: (typeof medias)[number]) => number) => r2(medias.reduce((s, m) => s + f(m), 0) / medias.length);
    const punto: Record<string, unknown> = {
      tiempo: iso(inicio),
      cpu_usage_pct: media((m) => m.cpu),
      ram_usage_mb: media((m) => m.ramMb),
      ram_usage_pct: media((m) => m.ram),
      disk_usage_pct: media((m) => m.disco),
      network_latency_ms: media((m) => m.red),
      muestras: medias.reduce((s, m) => s + m.muestras, 0),
      banda_cpu_min: null, banda_cpu_max: null, banda_ram_min: null, banda_ram_max: null, banda_red_min: null, banda_red_max: null,
    };
    const srv = servidores[0];
    if (servidorId && srv.anomalias_activas) {
      const numero = franja(inicio);
      for (const metrica of METRICAS_DINAMICAS) {
        const { b: bandaMetrica, limite, estado: estadoBanda } = bandaEfectiva(srv, metrica, numero, calculadaEn);
        if (estadoBanda === 'lista') {
          punto[`banda_${metrica}_min`] = bandaMetrica.q05;
          punto[`banda_${metrica}_max`] = limite;
        }
      }
    }
    puntos.push(punto);
  }
  return { rango, intervalo_segundos: segundos, puntos };
}

function lineaBase(c: Contexto, srv: ServidorDemo) {
  const actual = franja(c.ahora);
  const calculadaEn = Math.floor(c.ahora / HORA) * HORA;
  const resumen = METRICAS_DINAMICAS.map((metrica) => ({ metrica, lista: 0, aprendiendo: 0, irregular: 0, cubierta: 0 }));
  const franjasActuales = [];
  const conDatos = srv.sim.desde !== null && srv.sim.desde < calculadaEn && srv.anomalias_activas;
  if (conDatos) {
    for (const [i, metrica] of METRICAS_DINAMICAS.entries()) {
      for (let numero = 0; numero < 48; numero++) {
        const { b, limite, estado: estadoBanda } = bandaEfectiva(srv, metrica, numero, calculadaEn);
        if (b.muestras === 0) continue;
        resumen[i][estadoBanda]++;
        if (numero === actual) {
          franjasActuales.push({
            metrica, franja: numero, descripcion: describirFranja(numero), estado: estadoBanda,
            q05: b.q05, q50: b.q50, q95: b.q95, limite, muestras: b.muestras, dias: b.dias,
          });
        }
      }
    }
  }
  return {
    anomalias_activas: srv.anomalias_activas,
    sensibilidad: srv.sensibilidad,
    calculada_en: conDatos ? iso(calculadaEn) : null,
    muestras_minimas: MUESTRAS_MINIMAS,
    dias_minimos: DIAS_MINIMOS,
    franja_actual: actual,
    descripcion_franja_actual: describirFranja(actual),
    actual: franjasActuales,
    resumen,
  };
}

// -------------------------------------------------------------------
// Servicios
// -------------------------------------------------------------------
const PRIORIDAD = (estadoServicio: string | null) =>
  ['fallido', 'detenido', 'no_encontrado'].includes(estadoServicio ?? '') ? 0
    : estadoServicio === 'degradado' ? 1
      : ['iniciando', 'deteniendo', 'recargando', 'pausado'].includes(estadoServicio ?? '') ? 2
        : estadoServicio === null ? 3 : 4;

/** Último informe de servicios del agente (cada minuto) o el último cambio, lo que sea más reciente. */
function informadoEn(e: Estado, srv: ServidorDemo, ahora: number): number | null {
  const { desde, hasta } = srv.sim;
  if (desde === null || ahora < desde + 5 * SEG) return null;
  const limite = hasta !== null && hasta < ahora ? hasta : ahora;
  const periodico = Math.floor((limite - srv.desfaseServicios) / MIN) * MIN + srv.desfaseServicios;
  return Math.max(periodico > limite ? periodico - MIN : periodico, e.ultimoInforme.get(srv.id) ?? 0, desde + 5 * SEG);
}

function respuestaVigilado(e: Estado, srv: ServidorDemo, v: VigiladoDemo, ahora: number) {
  const informado = informadoEn(e, srv, ahora);
  const servicio = informado !== null && informado >= (v.desde ?? 0) ? servicioDe(e, srv.id, v.origen, v.nombre) : undefined;
  return {
    id: v.id,
    servidor_id: srv.id,
    servidor_nombre: srv.nombre,
    origen: v.origen,
    nombre: v.nombre,
    descripcion: servicio?.descripcion ?? null,
    estado: servicio?.estado ?? null,
    arranque: servicio?.arranque ?? null,
    detalle: servicio?.detalle ?? null,
    acciones: servicio?.acciones ?? [],
    actualizado: servicio ? fecha(informado) : null,
    cambio_estado: servicio ? fecha(v.cambio_estado) : null,
  };
}

function vigiladosDe(c: Contexto, servidores: ServidorDemo[]) {
  const ids = new Set(servidores.map((s) => s.id));
  return c.e.vigilados
    .filter((v) => ids.has(v.servidor_id))
    .map((v) => respuestaVigilado(c.e, servidores.find((s) => s.id === v.servidor_id)!, v, c.ahora))
    .sort((a, b) => PRIORIDAD(a.estado) - PRIORIDAD(b.estado) || a.servidor_nombre.localeCompare(b.servidor_nombre)
      || a.origen.localeCompare(b.origen) || a.nombre.localeCompare(b.nombre));
}

function serviciosServidor(c: Contexto, srv: ServidorDemo) {
  const informado = informadoEn(c.e, srv, c.ahora);
  const claves = new Set(c.e.vigilados.filter((v) => v.servidor_id === srv.id).map((v) => `${v.origen}|${v.nombre}`));
  return {
    actualizado: fecha(informado),
    disponibles: informado === null ? [] : (c.e.servicios.get(srv.id) ?? []).map((s) => ({ ...s, vigilado: claves.has(`${s.origen}|${s.nombre}`) })),
    vigilados: vigiladosDe(c, [srv]).filter((v) => v.servidor_id === srv.id),
  };
}

function siguienteVigilado(e: Estado) {
  return e.vigilados.reduce((m, v) => Math.max(m, v.id), 0) + 1;
}

/** Resultado de una comprobación HTTP tal como la haría el agente. */
function resultadoHttp(comprobacion: ComprobacionDemo): ServicioDemo {
  const latencia = Math.round(35 + aleatorio(comprobacion.id * 31 + comprobacion.url.length, 7) * 170);
  const detalle: Record<string, number> = { codigo: 200, latencia_ms: latencia };
  let estadoHttp: ServicioDemo['estado'] = 'activo';
  if (comprobacion.codigo_esperado !== null && comprobacion.codigo_esperado !== 200) {
    estadoHttp = 'fallido';
    detalle.esperado = comprobacion.codigo_esperado;
  } else if (comprobacion.latencia_max_ms !== null && latencia > comprobacion.latencia_max_ms) {
    estadoHttp = 'degradado';
    detalle.latencia_max_ms = comprobacion.latencia_max_ms;
  }
  return { origen: 'http', nombre: comprobacion.nombre, descripcion: null, estado: estadoHttp, arranque: null, detalle, acciones: [] };
}

function datosComprobacion(cuerpo: Record<string, unknown>) {
  const nombre = String(cuerpo.nombre ?? '').split(/\s+/).filter(Boolean).join(' ');
  const url = String(cuerpo.url ?? '').trim();
  const errores: string[] = [];
  if (!nombre) errores.push('El nombre no puede estar vacío.');
  if (nombre.length > 100) errores.push('String should have at most 100 characters');
  let valida = false;
  try {
    const partes = new URL(url);
    valida = ['http:', 'https:'].includes(partes.protocol) && Boolean(partes.hostname);
    if (partes.username || partes.password) errores.push('No incluyas usuario ni contraseña en la URL.');
  } catch {
    valida = false;
  }
  if (!valida) errores.push('La URL debe empezar por http:// o https:// e incluir un servidor.');
  const numero = (valor: unknown) => (valor === null || valor === undefined || valor === '' ? null : Number(valor));
  const codigo = numero(cuerpo.codigo_esperado);
  const latencia = numero(cuerpo.latencia_max_ms);
  if (codigo !== null && (!Number.isInteger(codigo) || codigo < 100 || codigo > 599)) errores.push('El código esperado debe estar entre 100 y 599');
  if (latencia !== null && (!Number.isInteger(latencia) || latencia < 1 || latencia > 60000)) errores.push('La latencia máxima debe estar entre 1 y 60000 ms');
  if (errores.length) throw validacion(...errores);
  return { nombre, url, codigo_esperado: codigo, latencia_max_ms: latencia };
}

/** El agente ejecuta la comprobación en su siguiente pasada (aquí, a los pocos segundos). */
function programarComprobacion(c: Contexto, srv: ServidorDemo, comprobacion: ComprobacionDemo, vigilado: VigiladoDemo) {
  const lista = c.e.servicios.get(srv.id) ?? [];
  const resultado = resultadoHttp(comprobacion);
  c.e.servicios.set(srv.id, [...lista.filter((s) => !(s.origen === 'http' && s.nombre === comprobacion.nombre)), resultado]);
  const momento = c.ahora + 8 * SEG;
  vigilado.desde = momento;
  vigilado.cambio_estado = momento;
  c.e.ultimoInforme.set(srv.id, momento);
  if (resultado.estado !== 'activo' && online(srv, c.ahora)) {
    nuevaAlerta(c.e, {
      servidor_id: srv.id, clave: `servicio:http:${comprobacion.nombre}`, tipo: 'servicio',
      gravedad: resultado.estado === 'degradado' ? 'aviso' : 'critico', mensaje: mensajeServicio('http', comprobacion.nombre, resultado.estado, null),
      valor: null, limite: null, tiempo: momento, visible: momento, resuelta_en: null, resolucion: null, finProgramado: null,
      reconocida_por: null, reconocida_en: null, silenciada: false,
    });
  }
}

// -------------------------------------------------------------------
// Auditoría
// -------------------------------------------------------------------
const ACCIONES_AUDITORIA: Record<string, [string, string]> = {
  'empresa.crear': ['configuracion', 'Alta de la empresa'],
  'empresa.smtp': ['configuracion', 'Correo de la empresa (SMTP)'],
  'servidor.crear': ['configuracion', 'Alta de servidor'],
  'servidor.renombrar': ['configuracion', 'Servidor renombrado'],
  'servidor.eliminar': ['configuracion', 'Borrado de servidor'],
  'servidor.token': ['configuracion', 'Nuevo token del agente'],
  'servidor.reglas': ['configuracion', 'Reglas de alerta'],
  'servidor.silencio': ['configuracion', 'Silencio de notificaciones'],
  'servidor.tecnicos': ['configuracion', 'Técnicos asignados'],
  'servicios.vigilados': ['configuracion', 'Servicios vigilados'],
  'comprobacion.crear': ['configuracion', 'Alta de comprobación HTTP'],
  'comprobacion.editar': ['configuracion', 'Cambio de comprobación HTTP'],
  'comprobacion.borrar': ['configuracion', 'Borrado de comprobación HTTP'],
  'servicio.accion': ['configuracion', 'Acción sobre un servicio'],
  'usuario.crear': ['configuracion', 'Alta de usuario'],
  'usuario.eliminar': ['configuracion', 'Borrado de usuario'],
  'cuenta.avisos': ['configuracion', 'Canales de aviso'],
  'alerta.reconocer': ['alertas', 'Alerta reconocida'],
  'alerta.resolver': ['alertas', 'Alerta resuelta a mano'],
  'sesion.inicio': ['accesos', 'Inicio de sesión'],
  'sesion.fallido': ['accesos', 'Inicio de sesión fallido'],
  'cuenta.password': ['accesos', 'Cambio de contraseña'],
  'cuenta.recuperar': ['accesos', 'Recuperación de contraseña'],
  'cuenta.restablecer': ['accesos', 'Contraseña restablecida'],
  'usuario.password': ['accesos', 'Contraseña temporal asignada'],
  'informe.servidor': ['informes', 'Informe PDF de servidor'],
  'informe.general': ['informes', 'Informe PDF general'],
  'auditoria.exportar': ['informes', 'Exportación a CSV'],
};
const NOMBRE_CATEGORIA: Record<string, string> = { configuracion: 'Configuración', alertas: 'Alertas', accesos: 'Accesos', informes: 'Informes' };

const ETIQUETA_CAMPO: Record<string, string> = {
  nombre: 'Nombre',
  aviso_cpu: 'CPU · aviso (%)', umbral_cpu: 'CPU · crítico (%)',
  aviso_ram: 'RAM · aviso (%)', umbral_ram: 'RAM · crítico (%)',
  aviso_disco: 'Disco · aviso (%)', umbral_disco: 'Disco · crítico (%)',
  aviso_red: 'Latencia · aviso (ms)', umbral_red: 'Latencia · crítico (ms)',
  alerta_duracion_min: 'Minutos para alertar',
  alerta_desconexion: 'Avisar si el agente deja de enviar datos',
  anomalias_activas: 'Avisar de valores inusuales para la hora',
  sensibilidad: 'Sensibilidad',
  smtp_host: 'Servidor SMTP', smtp_port: 'Puerto SMTP', smtp_user: 'Usuario SMTP', smtp_from: 'Remitente', smtp_password: 'Contraseña SMTP',
  discord_webhook: 'Webhook de Discord', slack_webhook: 'Webhook de Slack', recibir_alertas_email: 'Recibir alertas por correo',
  url: 'URL', codigo_esperado: 'Código esperado', latencia_max_ms: 'Latencia máxima (ms)',
};

function cambios(antes: Record<string, unknown>, despues: Record<string, unknown>, secretos: string[] = []) {
  return Object.keys(antes).flatMap((campo) => {
    let [a, d] = [antes[campo] ?? null, despues[campo] ?? null];
    if (a === d) return [];
    if (secretos.includes(campo)) [a, d] = [a ? '(oculto)' : null, d ? '(oculto)' : null];
    return [{ campo: ETIQUETA_CAMPO[campo] ?? campo, antes: a, despues: d }];
  });
}

function respuestaAuditoria(r: AuditoriaDemo) {
  const [categoria, texto] = ACCIONES_AUDITORIA[r.accion] ?? ['configuracion', r.accion];
  return {
    id: r.id, momento: iso(r.momento), usuario_email: r.usuario_email, categoria, accion: r.accion, accion_texto: texto,
    objetivo_tipo: r.objetivo_tipo, objetivo_id: r.objetivo_id, objetivo_nombre: r.objetivo_nombre, detalle: r.detalle,
    cambios: r.cambios, ip: r.ip,
  };
}

function filtrarAuditoria(c: Contexto) {
  exigirAdmin(c);
  const p = c.params;
  const texto = String(p.q ?? '').trim().toLowerCase();
  const desde = p.desde ? Date.parse(String(p.desde)) : null;
  const hasta = p.hasta ? Date.parse(String(p.hasta)) : null;
  return c.e.auditoria
    .filter((r) => !p.categoria || (ACCIONES_AUDITORIA[r.accion]?.[0] ?? '') === p.categoria)
    .filter((r) => !p.usuario || (r.usuario_email ?? '').toLowerCase() === String(p.usuario).trim().toLowerCase())
    .filter((r) => !p.servidor_id || (r.objetivo_tipo === 'servidor' && r.objetivo_id === p.servidor_id))
    .filter((r) => desde === null || r.momento >= desde)
    .filter((r) => hasta === null || r.momento < hasta)
    .filter((r) => !texto || [r.detalle, r.objetivo_nombre, r.usuario_email, r.ip].some((v) => (v ?? '').toLowerCase().includes(texto)))
    .sort((a, b) => b.momento - a.momento || b.id - a.id);
}

const celdaCsv = (valor: unknown) => {
  let texto = valor === null || valor === undefined ? '' : String(valor);
  if (['=', '+', '-', '@', '\t', '\r'].includes(texto[0] ?? '')) texto = `'${texto}`;
  return /[;"\n\r]/.test(texto) ? `"${texto.replace(/"/g, '""')}"` : texto;
};

const textoCambios = (lista: AuditoriaDemo['cambios']) => (lista ?? [])
  .map((ca) => {
    const v = (x: unknown) => (x === null || x === undefined ? 'vacío' : x === true ? 'sí' : x === false ? 'no' : String(x));
    return `${ca.campo}: ${v(ca.antes)} → ${v(ca.despues)}`;
  })
  .join('; ');

const fechaPeninsular = (ms: number) => new Date(ms).toLocaleString('es-ES', {
  timeZone: 'Europe/Madrid', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit',
}).replace(',', '');

// -------------------------------------------------------------------
// Rutas
// -------------------------------------------------------------------
type Resultado = { status?: number; data: unknown; headers?: Record<string, string> };
type Manejador = (c: Contexto, m: string[]) => Resultado | Promise<Resultado>;
const ok = (data: unknown, status = 200): Resultado => ({ data, status });

function reglasDe(srv: Reglas): Reglas {
  return Object.fromEntries(Object.keys(REGLAS_POR_DEFECTO).map((k) => [k, srv[k as keyof Reglas]])) as unknown as Reglas;
}

const PREFIJOS_DISCORD = ['https://discord.com/api/webhooks/', 'https://discordapp.com/api/webhooks/'];
const PREFIJO_SLACK = 'https://hooks.slack.com/';
const EMAIL_VALIDO = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

async function descargarPdf(c: Contexto, fichero: string, nombre: string): Promise<Resultado> {
  const respuesta = await fetch(`${RUTA_INFORMES}/${fichero}`);
  if (!respuesta.ok) throw error(404, 'No se encontró el informe de ejemplo.');
  return {
    data: await respuesta.blob(),
    headers: { 'content-type': 'application/pdf', 'content-disposition': `attachment; filename="${nombre}.pdf"` },
  };
}

const RUTAS: [string, RegExp, Manejador][] = [
  // ----- Usuarios y cuenta -----
  ['GET', /^\/usuarios\/me$/, (c) => ok({ ...c.usuario, empresa_id: EMPRESA.id })],
  ['GET', /^\/usuarios\/empleados$/, (c) => {
    exigirAdmin(c);
    return ok([...c.e.usuarios].sort((a, b) => a.email.localeCompare(b.email)).map(({ id, email, rol }) => ({ id, email, rol })));
  }],
  ['POST', /^\/usuarios\/empleados$/, (c) => {
    exigirAdmin(c);
    const email = String(c.cuerpo.email ?? '').trim().toLowerCase();
    const password = String(c.cuerpo.password ?? '');
    const rol = (c.cuerpo.rol === 'admin' ? 'admin' : 'usuario') as Rol;
    const errores = [];
    if (!EMAIL_VALIDO.test(email)) errores.push('value is not a valid email address: An email address must have an @-sign.');
    if (password.length < 8) errores.push('String should have at least 8 characters');
    if (errores.length) throw validacion(...errores);
    if (c.e.usuarios.some((u) => u.email === email)) throw error(400, 'Este email ya está registrado.');
    const nuevo: UsuarioDemo = { id: uuid(), email, rol, discord_webhook: null, slack_webhook: null, recibir_alertas_email: true };
    c.e.usuarios.push(nuevo);
    auditar(c, 'usuario.crear', `Alta de ${email} como ${rol}`, deUsuario(nuevo));
    return ok({ mensaje: `Usuario ${email} añadido a tu equipo.` });
  }],
  ['DELETE', /^\/usuarios\/empleados\/([^/]+)$/, (c, [id]) => {
    exigirAdmin(c);
    if (id === c.usuario.id) throw error(400, 'No puedes eliminar tu propia cuenta de administrador.');
    const empleado = c.e.usuarios.find((u) => u.id === id);
    if (!empleado) throw error(404, 'Usuario no encontrado o no pertenece a tu equipo.');
    if (Object.values(USUARIO_DEMO).includes(id)) {
      throw error(400, 'En la demo no se puede borrar esta cuenta: es la que se usa para entrar como administrador o como técnico.');
    }
    c.e.usuarios = c.e.usuarios.filter((u) => u.id !== id);
    for (const srv of c.e.servidores) srv.acceso = srv.acceso.filter((u) => u !== id);
    auditar(c, 'usuario.eliminar', `Borró la cuenta de ${empleado.email} (${empleado.rol})`, deUsuario(empleado));
    return ok({ mensaje: 'Empleado eliminado correctamente del sistema.' });
  }],
  ['PUT', /^\/usuarios\/empleados\/([^/]+)\/password$/, (c, [id]) => {
    exigirAdmin(c);
    if (id === c.usuario.id) throw error(400, 'Para cambiar tu propia contraseña usa Ajustes.');
    const empleado = c.e.usuarios.find((u) => u.id === id);
    if (!empleado) throw error(404, 'Usuario no encontrado o no pertenece a tu equipo.');
    if (String(c.cuerpo.password_nueva ?? '').length < 8) throw validacion('String should have at least 8 characters');
    auditar(c, 'usuario.password', `Asignó una contraseña temporal a ${empleado.email}; sus sesiones se cerraron`, deUsuario(empleado));
    return ok({ mensaje: `Contraseña de ${empleado.email} restablecida. Sus sesiones abiertas se han cerrado.` });
  }],
  ['PUT', /^\/usuarios\/ajustes$/, (c) => {
    const limpio = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : null);
    const discord = limpio(c.cuerpo.discord_webhook);
    const slack = limpio(c.cuerpo.slack_webhook);
    if (discord && !PREFIJOS_DISCORD.some((p) => discord.startsWith(p))) throw validacion(`El webhook de Discord debe empezar por ${PREFIJOS_DISCORD[0]}`);
    if (slack && !slack.startsWith(PREFIJO_SLACK)) throw validacion(`El webhook de Slack debe empezar por ${PREFIJO_SLACK}`);
    const u = c.usuario;
    const antes = { discord_webhook: u.discord_webhook, slack_webhook: u.slack_webhook, recibir_alertas_email: u.recibir_alertas_email };
    u.discord_webhook = discord;
    u.slack_webhook = slack;
    u.recibir_alertas_email = c.cuerpo.recibir_alertas_email === undefined ? true : Boolean(c.cuerpo.recibir_alertas_email);
    const lista = cambios(antes, { discord_webhook: u.discord_webhook, slack_webhook: u.slack_webhook, recibir_alertas_email: u.recibir_alertas_email },
      ['discord_webhook', 'slack_webhook']);
    if (lista.length) auditar(c, 'cuenta.avisos', 'Cambió sus canales de aviso', { ...deUsuario(u), cambios: lista });
    return ok({ mensaje: 'Ajustes actualizados correctamente' });
  }],
  ['PUT', /^\/usuarios\/me\/password$/, (c) => {
    const actual = String(c.cuerpo.password_actual ?? '');
    const nueva = String(c.cuerpo.password_nueva ?? '');
    if (nueva.length < 8) throw validacion('String should have at least 8 characters');
    if (!actual) throw error(400, 'La contraseña actual no es correcta.');
    if (actual === nueva) throw error(400, 'La nueva contraseña debe ser distinta de la actual.');
    auditar(c, 'cuenta.password', 'Cambió su contraseña; sus demás sesiones se cerraron');
    return ok({ access_token: `demo.${c.usuario.rol === 'admin' ? 'admin' : 'tecnico'}`, token_type: 'bearer' });
  }],
  ['POST', /^\/usuarios\/recuperar-password$/, () => ok({ mensaje: 'Si el correo está registrado, recibirás un enlace para restablecer la contraseña.' })],
  ['POST', /^\/usuarios\/restablecer-password$/, () => { throw error(400, 'El enlace no es válido o ha caducado. Solicita uno nuevo.'); }],
  ['GET', /^\/usuarios\/empresa\/smtp$/, (c) => {
    exigirAdmin(c);
    const { smtp_host, smtp_port, smtp_user, smtp_from, has_password } = c.e.smtp;
    return ok({ smtp_host, smtp_port, smtp_user, smtp_from, has_password });
  }],
  ['PUT', /^\/usuarios\/empresa\/smtp$/, (c) => {
    exigirAdmin(c);
    const limpio = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : null);
    const puerto = c.cuerpo.smtp_port === null || c.cuerpo.smtp_port === undefined || c.cuerpo.smtp_port === '' ? null : Number(c.cuerpo.smtp_port);
    if (puerto !== null && (!Number.isInteger(puerto) || puerto < 1 || puerto > 65535)) throw validacion('Input should be less than or equal to 65535');
    const s = c.e.smtp;
    const antes = { smtp_host: s.smtp_host, smtp_port: s.smtp_port, smtp_user: s.smtp_user, smtp_from: s.smtp_from, smtp_password: s.has_password };
    const empresa = { objetivo_tipo: 'empresa', objetivo_id: EMPRESA.id, objetivo_nombre: EMPRESA.nombre };
    const host = limpio(c.cuerpo.smtp_host);
    if (host === null) {
      c.e.smtp = { smtp_host: null, smtp_port: null, smtp_user: null, smtp_from: null, has_password: false };
      const lista = cambios(antes, { ...c.e.smtp, smtp_password: false }, ['smtp_password']);
      if (lista.length) auditar(c, 'empresa.smtp', 'Quitó la configuración de correo propia: se usa la global', { ...empresa, cambios: lista });
      return ok({ mensaje: 'Configuración SMTP eliminada: se usará la configuración global del sistema.' });
    }
    const nuevaPassword = limpio(c.cuerpo.smtp_password);
    c.e.smtp = {
      smtp_host: host, smtp_port: puerto, smtp_user: limpio(c.cuerpo.smtp_user), smtp_from: limpio(c.cuerpo.smtp_from),
      has_password: s.has_password || nuevaPassword !== null,
    };
    const despues = { ...c.e.smtp, smtp_password: nuevaPassword ? `nueva:${c.ahora}` : s.has_password };
    const lista = cambios(antes, despues, ['smtp_password']);
    if (lista.length) auditar(c, 'empresa.smtp', 'Cambió la configuración de correo de la empresa', { ...empresa, cambios: lista });
    return ok({ mensaje: 'Configuración SMTP de la empresa actualizada correctamente' });
  }],
  ['POST', /^\/usuarios\/empresa\/smtp\/prueba$/, (c) => {
    exigirAdmin(c);
    return ok({ mensaje: `En la demo no se envían correos. Con un servidor SMTP real, ahora llegaría un correo de prueba a ${c.usuario.email}.` });
  }],

  // ----- Servidores -----
  ['GET', /^\/servidores$/, (c) => ok(visibles(c).map((s) => respuestaServidor(c, s)))],
  ['POST', /^\/servidores$/, (c) => {
    exigirAdmin(c);
    const nombre = String(c.cuerpo.nombre ?? '').trim();
    const ip = String(c.cuerpo.ip_direccion ?? '').trim();
    if (!nombre || nombre.length > 100 || !ip || ip.length > 100) throw validacion('El nombre y la IP deben tener entre 1 y 100 caracteres');
    const id = uuid();
    const semilla = 100 + Math.floor(Math.random() * 1e6);
    const srv: ServidorDemo = {
      ...REGLAS_POR_DEFECTO, id, nombre, ip_direccion: ip, silenciado_hasta: null, acceso: [c.usuario.id], permiteAcciones: false,
      so: 'linux', desfaseServicios: Math.floor(Math.random() * 50) * SEG,
      sim: {
        id, ancla: c.e.ancla, picos: [], desde: c.ahora + 15 * SEG, hasta: null, cortes: [],
        perfil: {
          semilla, forma: 'oficina', cpu: { base: 5, amplitud: 18, ruido: 5 }, ram: { base: 34, amplitud: 8, ruido: 2 },
          red: { base: 12, amplitud: 4, ruido: 3 }, ramTotalMb: 4096, cron: 6,
          discos: [{ device: '/', totalGb: 40, usadoGb: 9.8, gbDia: 0.02, logsGbDia: 0.1, os_gb: 7.4, logs_gb: 0.6 }],
        },
      },
    };
    c.e.servidores.push(srv);
    const sis = (n: string, d: string): ServicioDemo => ({
      origen: 'sistema', nombre: n, descripcion: d, estado: 'activo', arranque: 'automatico', detalle: null, acciones: [],
    });
    c.e.servicios.set(id, [
      sis('ssh', 'OpenBSD Secure Shell server'), sis('cron', 'Regular background program processing daemon'),
      sis('rsyslog', 'System Logging Service'), sis('systemd-timesyncd', 'Network Time Synchronization'),
      sis('ufw', 'Uncomplicated firewall'), sis('unattended-upgrades', 'Unattended Upgrades Shutdown'),
    ]);
    auditar(c, 'servidor.crear', `Alta del servidor ${nombre} (${ip})`, deServidor(srv));
    return ok({ ...respuestaServidor(c, srv), token_auth: tokenAleatorio() }, 201);
  }],
  ['GET', /^\/servidores\/reporte-pdf$/, async (c) => {
    const periodo = String(c.params.periodo ?? '24h');
    const lista = visibles(c);
    if (lista.length === 0) throw error(404, 'No hay servidores de los que hacer el informe.');
    const tecnico = !esAdmin(c.usuario);
    auditar(c, 'informe.general', `Informe general (${{ '24h': 'últimas 24 horas', '7d': 'últimos 7 días', '30d': 'últimos 30 días' }[periodo] ?? periodo}, ${lista.length} servidor${lista.length === 1 ? '' : 'es'})`);
    return descargarPdf(c, `general${tecnico ? '-tecnico' : ''}_${periodo}.pdf`, `Informe_general_${EMPRESA.nombre.replace(/\s+/g, '_')}_${periodo}`);
  }],
  ['GET', /^\/servidores\/([^/]+)\/reporte-pdf$/, async (c, [id]) => {
    const srv = servidorPermitido(c, id);
    const periodo = String(c.params.periodo ?? '24h');
    const original = NOMBRES_INICIALES.get(srv.id);
    if (!original) throw error(404, 'En la demo solo hay informes de ejemplo de los seis servidores iniciales.');
    auditar(c, 'informe.servidor', `Informe del servidor (${{ '24h': 'últimas 24 horas', '7d': 'últimos 7 días', '30d': 'últimos 30 días' }[periodo] ?? periodo})`, deServidor(srv));
    return descargarPdf(c, `${original}_${periodo}.pdf`, `Informe_${srv.nombre}_${periodo}`);
  }],
  ['POST', /^\/servidores\/([^/]+)\/regenerar-token$/, (c, [id]) => {
    const srv = servidorAdmin(c, id);
    auditar(c, 'servidor.token', 'Generó un token nuevo para el agente; el anterior dejó de valer', deServidor(srv));
    return ok({ token_auth: tokenAleatorio() });
  }],
  ['PUT', /^\/servidores\/([^/]+)\/reglas-alerta$/, (c, [id]) => {
    const srv = servidorAdmin(c, id);
    const b = c.cuerpo;
    const num = (k: string) => Number(b[k]);
    const errores: string[] = [];
    for (const [m, nombre] of [['cpu', 'CPU'], ['ram', 'RAM'], ['disco', 'disco'], ['red', 'latencia']]) {
      const aviso = num(`aviso_${m}`);
      const critico = num(`umbral_${m}`);
      if (!(aviso > 0) || !(critico > 0) || (m !== 'red' && (aviso > 100 || critico > 100))) {
        errores.push(m === 'red' ? 'La latencia debe ser mayor que 0' : 'Los porcentajes deben estar entre 0 y 100');
      } else if (aviso > critico) {
        errores.push(`El límite de aviso de ${nombre} no puede ser mayor que el crítico`);
      }
    }
    const duracion = num('alerta_duracion_min');
    if (!Number.isInteger(duracion) || duracion < 1 || duracion > 60) errores.push('Input should be less than or equal to 60');
    if (errores.length) throw validacion(errores[0]);
    const antes = reglasDe(srv) as unknown as Record<string, unknown>;
    for (const m of ['cpu', 'ram', 'disco', 'red'] as const) {
      srv[`aviso_${m}`] = num(`aviso_${m}`);
      srv[`umbral_${m}`] = num(`umbral_${m}`);
    }
    srv.alerta_duracion_min = duracion;
    srv.alerta_desconexion = b.alerta_desconexion === undefined ? true : Boolean(b.alerta_desconexion);
    if (b.anomalias_activas !== undefined && b.anomalias_activas !== null) srv.anomalias_activas = Boolean(b.anomalias_activas);
    if (b.sensibilidad === 'baja' || b.sensibilidad === 'media' || b.sensibilidad === 'alta') srv.sensibilidad = b.sensibilidad;
    for (const alerta of c.e.alertas) {
      if (alerta.servidor_id !== srv.id || alerta.resuelta_en !== null || alerta.visible > c.ahora) continue;
      if ((alerta.clave === 'conexion' && !srv.alerta_desconexion) || (alerta.tipo === 'anomalia' && !srv.anomalias_activas)) {
        Object.assign(alerta, { resuelta_en: c.ahora, resolucion: 'sin_vigilancia', finProgramado: null });
      }
    }
    const lista = cambios(antes, reglasDe(srv) as unknown as Record<string, unknown>);
    if (lista.length) {
      auditar(c, 'servidor.reglas', `Cambió ${lista.length} regla${lista.length === 1 ? '' : 's'} de alerta`, { ...deServidor(srv), cambios: lista });
    }
    return ok({ mensaje: 'Reglas de alerta actualizadas correctamente' });
  }],
  ['GET', /^\/servidores\/([^/]+)\/linea-base$/, (c, [id]) => ok(lineaBase(c, servidorPermitido(c, id)))],
  ['POST', /^\/servidores\/([^/]+)\/silenciar$/, (c, [id]) => {
    const srv = servidorAdmin(c, id);
    const minutos = Number(c.cuerpo.minutos);
    if (!Number.isInteger(minutos) || minutos < 0 || minutos > 7 * 24 * 60) throw validacion('Input should be less than or equal to 10080');
    let mensaje: string;
    if (minutos === 0) {
      srv.silenciado_hasta = null;
      mensaje = 'Las alertas del servidor vuelven a notificarse';
    } else {
      srv.silenciado_hasta = c.ahora + minutos * MIN;
      mensaje = `Notificaciones silenciadas durante ${textoDuracion(c.ahora, srv.silenciado_hasta)}`;
    }
    auditar(c, 'servidor.silencio', mensaje, deServidor(srv));
    return ok({ mensaje, silenciado_hasta: fecha(srv.silenciado_hasta) });
  }],
  ['PUT', /^\/servidores\/([^/]+)\/asignar-usuarios$/, (c, [id]) => {
    const srv = servidorAdmin(c, id);
    const pedidos = Array.isArray(c.cuerpo.usuario_ids) ? c.cuerpo.usuario_ids.map(String) : [];
    const nuevos = c.e.usuarios.filter((u) => pedidos.includes(u.id));
    const emails = (ids: string[]) => c.e.usuarios.filter((u) => ids.includes(u.id)).map((u) => u.email).sort();
    const antes = emails(srv.acceso);
    srv.acceso = nuevos.map((u) => u.id);
    const despues = emails(srv.acceso);
    if (antes.join() !== despues.join()) {
      auditar(c, 'servidor.tecnicos', `Cambió quién puede ver el servidor (${despues.length} usuario${despues.length === 1 ? '' : 's'})`, {
        ...deServidor(srv), cambios: [{ campo: 'Con acceso', antes: antes.join(', ') || null, despues: despues.join(', ') || null }],
      });
    }
    return ok({ mensaje: 'Accesos actualizados correctamente' });
  }],
  ['PUT', /^\/servidores\/([^/]+)$/, (c, [id]) => {
    const srv = servidorAdmin(c, id);
    const nombre = String(c.cuerpo.nombre ?? '').trim();
    if (!nombre || nombre.length > 100) throw validacion('String should have at least 1 character');
    const anterior = srv.nombre;
    if (nombre !== anterior) {
      srv.nombre = nombre;
      auditar(c, 'servidor.renombrar', `Antes se llamaba ${anterior}`, { ...deServidor(srv), cambios: [{ campo: 'Nombre', antes: anterior, despues: nombre }] });
    }
    return ok({ mensaje: 'Nombre del servidor actualizado correctamente.' });
  }],
  ['DELETE', /^\/servidores\/([^/]+)$/, (c, [id]) => {
    const srv = servidorAdmin(c, id);
    const e = c.e;
    e.servidores = e.servidores.filter((s) => s.id !== id);
    e.alertas = e.alertas.filter((a) => a.servidor_id !== id);
    e.vigilados = e.vigilados.filter((v) => v.servidor_id !== id);
    e.comprobaciones = e.comprobaciones.filter((x) => x.servidor_id !== id);
    e.acciones = e.acciones.filter((a) => a.servidor_id !== id);
    e.servicios.delete(id);
    auditar(c, 'servidor.eliminar', `Borró el servidor ${srv.nombre} (${srv.ip_direccion}) con todo su histórico`, deServidor(srv));
    return ok({ mensaje: 'Servidor y todas sus métricas eliminados correctamente.' });
  }],

  // ----- Servicios vigilados, comprobaciones y acciones -----
  ['GET', /^\/servidores\/([^/]+)\/servicios$/, (c, [id]) => ok(serviciosServidor(c, servidorPermitido(c, id)))],
  ['PUT', /^\/servidores\/([^/]+)\/servicios-vigilados$/, (c, [id]) => {
    const srv = servidorAdmin(c, id);
    const pedidos = (Array.isArray(c.cuerpo.servicios) ? c.cuerpo.servicios : [])
      .map((s: { origen?: string; nombre?: string }) => ({ origen: (s.origen ?? 'sistema') as Origen, nombre: String(s.nombre ?? '').trim() }))
      .filter((s) => s.origen !== 'http' && s.nombre);
    if (pedidos.length > 100) throw validacion('Se pueden vigilar como mucho 100 servicios por servidor.');
    const clave = (s: { origen: string; nombre: string }) => `${s.origen}|${s.nombre}`;
    const pedidasSet = new Set(pedidos.map(clave));
    const actuales = c.e.vigilados.filter((v) => v.servidor_id === srv.id && v.origen !== 'http');
    const quitados = actuales.filter((v) => !pedidasSet.has(clave(v)));
    const actualesSet = new Set(actuales.map(clave));
    const nuevos = pedidos.filter((s, i) => !actualesSet.has(clave(s)) && pedidos.findIndex((p) => clave(p) === clave(s)) === i);
    for (const v of quitados) resolverSinVigilancia(c.e, srv.id, `servicio:${v.origen}:${v.nombre}`, c.ahora);
    c.e.vigilados = c.e.vigilados.filter((v) => !quitados.includes(v));
    for (const s of nuevos) {
      c.e.vigilados.push({ id: siguienteVigilado(c.e), servidor_id: srv.id, origen: s.origen, nombre: s.nombre, cambio_estado: c.ahora });
    }
    if (nuevos.length || quitados.length) {
      const partes = [];
      if (nuevos.length) partes.push(`empezó a vigilar ${nuevos.length}`);
      if (quitados.length) partes.push(`dejó de vigilar ${quitados.length}`);
      const texto = `${partes.join(' y ')} servicio${nuevos.length + quitados.length === 1 ? '' : 's'}`;
      auditar(c, 'servicios.vigilados', texto.charAt(0).toUpperCase() + texto.slice(1), {
        ...deServidor(srv),
        cambios: [
          ...[...nuevos].sort((a, b) => clave(a).localeCompare(clave(b))).map((s) => ({ campo: etiquetaServicio(s.origen, s.nombre), antes: 'no vigilado', despues: 'vigilado' })),
          ...[...quitados].sort((a, b) => clave(a).localeCompare(clave(b))).map((s) => ({ campo: etiquetaServicio(s.origen, s.nombre), antes: 'vigilado', despues: 'no vigilado' })),
        ],
      });
    }
    return ok(serviciosServidor(c, srv));
  }],
  ['GET', /^\/servicios\/vigilados$/, (c) => {
    const id = c.params.servidor_id ? String(c.params.servidor_id) : null;
    if (id && !visibles(c).some((s) => s.id === id)) throw error(404, 'Servidor no encontrado.');
    return ok(vigiladosDe(c, id ? visibles(c).filter((s) => s.id === id) : visibles(c)));
  }],
  ['GET', /^\/servicios\/acciones$/, (c) => {
    const id = c.params.servidor_id ? String(c.params.servidor_id) : null;
    const lista = visibles(c);
    if (id && !lista.some((s) => s.id === id)) throw error(404, 'Servidor no encontrado.');
    const ids = new Set(id ? [id] : lista.map((s) => s.id));
    return ok(c.e.acciones
      .filter((a) => ids.has(a.servidor_id))
      .sort((a, b) => b.creada - a.creada || b.id - a.id)
      .slice(0, Number(c.params.limite ?? 100))
      .map((a) => ({
        ...a, servidor_nombre: lista.find((s) => s.id === a.servidor_id)?.nombre ?? '?',
        creada: iso(a.creada), enviada: fecha(a.enviada), terminada: fecha(a.terminada),
      })));
  }],
  ['POST', /^\/servidores\/([^/]+)\/acciones$/, (c, [id]) => {
    const srv = servidorAdmin(c, id);
    const origen = (c.cuerpo.origen ?? 'sistema') as Origen;
    const nombre = String(c.cuerpo.nombre ?? '');
    const accion = c.cuerpo.accion as AccionServicio;
    if (!['reiniciar', 'parar', 'arrancar'].includes(accion)) throw validacion("Input should be 'reiniciar', 'parar' or 'arrancar'");
    if (!c.e.vigilados.some((v) => v.servidor_id === srv.id && v.origen === origen && v.nombre === nombre)) {
      throw error(400, 'Solo se puede actuar sobre servicios vigilados.');
    }
    const servicio = servicioDe(c.e, srv.id, origen, nombre);
    if (!servicio?.acciones.includes(accion)) {
      throw error(400, 'El agente de este servidor no permite esa acción sobre este servicio: activa «Permitir acciones desde el panel» en su menú (o arráncalo con --permitir-acciones) y comprueba que tiene permisos suficientes.');
    }
    const enCurso = c.e.acciones.filter((a) => a.servidor_id === srv.id && (a.estado === 'pendiente' || a.estado === 'enviada'));
    if (enCurso.some((a) => a.origen === origen && a.nombre === nombre)) throw error(409, 'Ya hay una acción en curso sobre este servicio.');
    if (enCurso.length >= 5) throw error(429, 'Hay demasiadas acciones en curso en este servidor: espera a que terminen.');
    const nueva: AccionDemo = {
      id: c.e.acciones.reduce((m, a) => Math.max(m, a.id), 0) + 1, servidor_id: srv.id, origen, nombre, accion, estado: 'pendiente',
      resultado: null, usuario_email: c.usuario.email, creada: c.ahora, enviada: null, terminada: null,
    };
    c.e.acciones.push(nueva);
    auditar(c, 'servicio.accion', `Pidió ${accion} ${etiquetaServicio(origen, nombre)}`, deServidor(srv));
    return ok({ ...nueva, servidor_nombre: srv.nombre, creada: iso(nueva.creada), enviada: null, terminada: null }, 201);
  }],
  ['GET', /^\/servidores\/([^/]+)\/comprobaciones$/, (c, [id]) => {
    const srv = servidorPermitido(c, id);
    return ok(c.e.comprobaciones.filter((x) => x.servidor_id === srv.id).sort((a, b) => a.id - b.id));
  }],
  ['POST', /^\/servidores\/([^/]+)\/comprobaciones$/, (c, [id]) => {
    const srv = servidorAdmin(c, id);
    const datos = datosComprobacion(c.cuerpo);
    const propias = c.e.comprobaciones.filter((x) => x.servidor_id === srv.id);
    if (propias.length >= 20) throw error(400, 'Como mucho 20 comprobaciones por servidor.');
    if (propias.some((x) => x.nombre.toLowerCase() === datos.nombre.toLowerCase())) {
      throw error(409, `Ya hay una comprobación llamada «${datos.nombre}» en este servidor.`);
    }
    const comprobacion: ComprobacionDemo = { id: c.e.comprobaciones.reduce((m, x) => Math.max(m, x.id), 0) + 1, servidor_id: srv.id, ...datos };
    c.e.comprobaciones.push(comprobacion);
    const vigilado: VigiladoDemo = { id: siguienteVigilado(c.e), servidor_id: srv.id, origen: 'http', nombre: datos.nombre, cambio_estado: null };
    c.e.vigilados.push(vigilado);
    programarComprobacion(c, srv, comprobacion, vigilado);
    auditar(c, 'comprobacion.crear', `Comprobación «${datos.nombre}» de ${datos.url}`, deServidor(srv));
    return ok(comprobacion, 201);
  }],
  ['PUT', /^\/servidores\/([^/]+)\/comprobaciones\/(\d+)$/, (c, [id, idComprobacion]) => {
    const srv = servidorAdmin(c, id);
    const comprobacion = c.e.comprobaciones.find((x) => x.servidor_id === srv.id && x.id === Number(idComprobacion));
    if (!comprobacion) throw error(404, 'Comprobación no encontrada.');
    const datos = datosComprobacion(c.cuerpo);
    if (c.e.comprobaciones.some((x) => x.servidor_id === srv.id && x.id !== comprobacion.id && x.nombre.toLowerCase() === datos.nombre.toLowerCase())) {
      throw error(409, `Ya hay una comprobación llamada «${datos.nombre}» en este servidor.`);
    }
    const antes = { nombre: comprobacion.nombre, url: comprobacion.url, codigo_esperado: comprobacion.codigo_esperado, latencia_max_ms: comprobacion.latencia_max_ms };
    resolverSinVigilancia(c.e, srv.id, `servicio:http:${comprobacion.nombre}`, c.ahora);
    c.e.vigilados = c.e.vigilados.filter((v) => !(v.servidor_id === srv.id && v.origen === 'http' && v.nombre === comprobacion.nombre));
    c.e.servicios.set(srv.id, (c.e.servicios.get(srv.id) ?? []).filter((s) => !(s.origen === 'http' && s.nombre === comprobacion.nombre)));
    Object.assign(comprobacion, datos);
    const vigilado: VigiladoDemo = { id: siguienteVigilado(c.e), servidor_id: srv.id, origen: 'http', nombre: datos.nombre, cambio_estado: null };
    c.e.vigilados.push(vigilado);
    programarComprobacion(c, srv, comprobacion, vigilado);
    const lista = cambios(antes, datos);
    if (lista.length) auditar(c, 'comprobacion.editar', `Comprobación «${comprobacion.nombre}»`, { ...deServidor(srv), cambios: lista });
    return ok(comprobacion);
  }],
  ['DELETE', /^\/servidores\/([^/]+)\/comprobaciones\/(\d+)$/, (c, [id, idComprobacion]) => {
    const srv = servidorAdmin(c, id);
    const comprobacion = c.e.comprobaciones.find((x) => x.servidor_id === srv.id && x.id === Number(idComprobacion));
    if (!comprobacion) throw error(404, 'Comprobación no encontrada.');
    resolverSinVigilancia(c.e, srv.id, `servicio:http:${comprobacion.nombre}`, c.ahora);
    c.e.vigilados = c.e.vigilados.filter((v) => !(v.servidor_id === srv.id && v.origen === 'http' && v.nombre === comprobacion.nombre));
    c.e.servicios.set(srv.id, (c.e.servicios.get(srv.id) ?? []).filter((s) => !(s.origen === 'http' && s.nombre === comprobacion.nombre)));
    c.e.comprobaciones = c.e.comprobaciones.filter((x) => x !== comprobacion);
    auditar(c, 'comprobacion.borrar', `Comprobación «${comprobacion.nombre}» de ${comprobacion.url}`, deServidor(srv));
    return { data: null, status: 204 };
  }],

  // ----- Métricas -----
  ['GET', /^\/metricas\/serie$/, (c) => ok(serie(c))],
  ['GET', /^\/metricas\/ultimas$/, (c) => {
    const id = c.params.servidor_id ? String(c.params.servidor_id) : null;
    const lista = id ? [servidorPermitido(c, id)] : visibles(c);
    return ok(lista.map((s) => ultimaLectura(s.sim, c.ahora)).filter(Boolean));
  }],

  // ----- Alertas -----
  ['GET', /^\/alertas$/, (c) => ok(listarAlertas(c, String(c.params.estado ?? 'todas'), Math.min(500, Number(c.params.limite ?? 200))))],
  ['GET', /^\/alertas\/pendientes$/, (c) => ok(listarAlertas(c, 'activas', 500))],
  ['PATCH', /^\/alertas\/(\d+)\/reconocer$/, (c, [id]) => {
    const alerta = alertaVisible(c, Number(id));
    if (alerta.resuelta_en !== null) throw error(409, 'La alerta ya está resuelta');
    if (alerta.reconocida_en === null) {
      auditar(c, 'alerta.reconocer', describirAlerta(alerta), objetivoDeAlerta(c.e, alerta));
      alerta.reconocida_por = c.usuario.email;
      alerta.reconocida_en = c.ahora;
    }
    return ok(respuestaAlerta(c.e, alerta, c.ahora));
  }],
  ['PATCH', /^\/alertas\/(\d+)\/resolver$/, (c, [id]) => {
    const alerta = alertaVisible(c, Number(id));
    if (alerta.resuelta_en === null) {
      if (alerta.reconocida_en === null) {
        alerta.reconocida_por = c.usuario.email;
        alerta.reconocida_en = c.ahora;
      }
      Object.assign(alerta, { resuelta_en: c.ahora, resolucion: 'manual', finProgramado: null });
      auditar(c, 'alerta.resolver', describirAlerta(alerta), objetivoDeAlerta(c.e, alerta));
    }
    return ok(respuestaAlerta(c.e, alerta, c.ahora));
  }],

  // ----- Auditoría -----
  ['GET', /^\/auditoria$/, (c) => {
    const lista = filtrarAuditoria(c);
    const limite = Math.min(200, Math.max(1, Number(c.params.limite ?? 50)));
    const desplazamiento = Math.max(0, Number(c.params.desplazamiento ?? 0));
    return ok({ total: lista.length, registros: lista.slice(desplazamiento, desplazamiento + limite).map(respuestaAuditoria) });
  }],
  ['GET', /^\/auditoria\/exportar$/, (c) => {
    const lista = filtrarAuditoria(c);
    const filas = [['Fecha (hora peninsular)', 'Usuario', 'Categoría', 'Acción', 'Objetivo', 'Detalle', 'Cambios', 'IP']];
    for (const r of lista) {
      const [categoria, texto] = ACCIONES_AUDITORIA[r.accion] ?? ['', r.accion];
      filas.push([fechaPeninsular(r.momento), r.usuario_email ?? '', NOMBRE_CATEGORIA[categoria] ?? categoria, texto, r.objetivo_nombre ?? '', r.detalle, textoCambios(r.cambios), r.ip ?? '']);
    }
    const csv = '﻿' + filas.map((f) => f.map(celdaCsv).join(';')).join('\r\n') + '\r\n';
    auditar(c, 'auditoria.exportar', `Exportó ${lista.length} registro${lista.length === 1 ? '' : 's'} a CSV`);
    const dia = new Date(c.ahora).toLocaleDateString('sv-SE', { timeZone: 'Europe/Madrid' });
    return {
      data: new Blob([csv], { type: 'text/csv;charset=utf-8' }),
      headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="Auditoria_${EMPRESA.nombre.replace(/\s+/g, '_')}_${dia}.csv"` },
    };
  }],
];

// -------------------------------------------------------------------
// Adaptador de axios
// -------------------------------------------------------------------
function leerCuerpo(datos: unknown): Record<string, unknown> {
  if (!datos) return {};
  if (typeof datos === 'string') {
    try {
      return JSON.parse(datos) as Record<string, unknown>;
    } catch {
      return Object.fromEntries(new URLSearchParams(datos));
    }
  }
  if (datos instanceof URLSearchParams) return Object.fromEntries(datos);
  return datos as Record<string, unknown>;
}

function rutaDe(config: InternalAxiosRequestConfig): string {
  const url = new URL(config.url ?? '/', 'http://demo.local/');
  return url.pathname.replace(/^\/api(?=\/)/, '').replace(/\/+$/, '') || '/';
}

const esperar = (ms: number) => new Promise((resolver) => setTimeout(resolver, ms));

/** Usuario de la demo según el token ("demo.admin" o "demo.tecnico"). */
function usuarioDelToken(e: Estado, cabecera: unknown): UsuarioDemo | undefined {
  const token = String(cabecera ?? '').replace(/^Bearer\s+/i, '');
  const rol = token === 'demo.admin' ? 'admin' : token === 'demo.tecnico' ? 'tecnico' : null;
  return rol ? e.usuarios.find((u) => u.id === USUARIO_DEMO[rol]) : undefined;
}

/** Datos del usuario con el que se entra en la demo (para guardar la sesión). */
export function usuarioDemo(rol: 'admin' | 'tecnico') {
  const e = obtenerEstado();
  const usuario = e.usuarios.find((u) => u.id === USUARIO_DEMO[rol])!;
  return { ...usuario, empresa_id: EMPRESA.id };
}

/** Anota el inicio de sesión del visitante en la auditoría. */
export function registrarEntrada(rol: 'admin' | 'tecnico') {
  const e = obtenerEstado();
  const usuario = e.usuarios.find((u) => u.id === USUARIO_DEMO[rol])!;
  auditar({ e, ahora: Date.now(), usuario, params: {}, cuerpo: {} }, 'sesion.inicio', 'Inició sesión en el panel', deUsuario(usuario));
}

export async function adaptadorDemo(config: InternalAxiosRequestConfig): Promise<AxiosResponse> {
  const e = obtenerEstado();
  if (NOMBRES_INICIALES.size === 0) for (const s of e.servidores) NOMBRES_INICIALES.set(s.id, s.nombre);
  // Un poco de espera, como una petición real (los indicadores de carga se llegan a ver)
  await esperar(90 + Math.random() * 160);

  const metodo = (config.method ?? 'get').toUpperCase();
  const ruta = rutaDe(config);
  const ahora = Date.now();
  avanzar(e, ahora);

  const responder = (status: number, data: unknown, headers: Record<string, string> = {}): AxiosResponse => ({
    data, status, statusText: String(status), headers: new AxiosHeaders(headers), config, request: {},
  });
  const fallar = (status: number, detail: unknown) => {
    const respuesta = responder(status, { detail });
    throw new AxiosError(`Request failed with status code ${status}`, status >= 500 ? AxiosError.ERR_BAD_RESPONSE : AxiosError.ERR_BAD_REQUEST, config, {}, respuesta);
  };

  const cabeceras = AxiosHeaders.from(config.headers ?? {});
  const usuario = usuarioDelToken(e, cabeceras.get('Authorization'));
  if (!usuario) return fallar(401, 'No se pudieron validar las credenciales');

  for (const [metodoRuta, patron, manejador] of RUTAS) {
    if (metodoRuta !== metodo) continue;
    const coincidencia = patron.exec(ruta);
    if (!coincidencia) continue;
    try {
      const contexto: Contexto = { e, ahora, usuario, params: (config.params ?? {}) as Record<string, unknown>, cuerpo: leerCuerpo(config.data) };
      const { data, status = 200, headers } = await manejador(contexto, coincidencia.slice(1).map(decodeURIComponent));
      const esBinario = data instanceof Blob;
      return responder(status, esBinario || data === null ? data : JSON.parse(JSON.stringify(data)), headers);
    } catch (err) {
      if (err instanceof ErrorApi) return fallar(err.status, err.detalle);
      throw err;
    }
  }
  return fallar(404, 'Not Found');
}
