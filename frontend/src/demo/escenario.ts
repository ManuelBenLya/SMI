/**
 * Escenario de la demo: una empresa ficticia con seis servidores, su equipo, sus servicios y lo
 * que les ha pasado en el último mes. Todo se calcula respecto al momento en que se entra en la
 * demo (`ancla`), así que siempre parece reciente. Lo usan la API simulada del navegador y el
 * script que genera los informes PDF de ejemplo con el backend real.
 */
import type {
  AccionServicio, Arranque, DetalleServicio, EstadoAccion, EstadoServicio, GravedadAlerta, Origen, Rol, Sensibilidad,
} from '@/services/tipos';
import { aleatorio, banda, discos, limiteNormal, valor, type MetricaSimulada, type Perfil, type Simulado } from './generador';
import { DIA, HORA, MIN, SEG, describirFranja, enMadrid, esLaborable, franja, horaMadrid, textoDuracion } from './reloj';

// -------------------------------------------------------------------
// Empresa y equipo
// -------------------------------------------------------------------
export const EMPRESA = { id: '6f1d2c3b-8a4e-4c1f-9b2a-1e5d7c9a0b11', nombre: 'Nébula Logística' };

export interface UsuarioDemo {
  id: string;
  email: string;
  rol: Rol;
  discord_webhook: string | null;
  slack_webhook: string | null;
  recibir_alertas_email: boolean | null;
}

const U = {
  laura: 'a1c4e2f0-3b5d-4e6f-8a9b-0c1d2e3f4a51',
  javier: 'b2d5f3a1-4c6e-4f70-9bac-1d2e3f4a5b62',
  carlos: 'c3e6a4b2-5d7f-4081-8cbd-2e3f4a5b6c73',
  marta: 'd4f7b5c3-6e80-4192-9dce-3f4a5b6c7d84',
};

export const usuariosIniciales = (): UsuarioDemo[] => [
  {
    id: U.laura, email: 'laura.martin@nebula.example', rol: 'admin',
    discord_webhook: 'https://discord.com/api/webhooks/1316000000000000000/demo-nebula-operaciones', slack_webhook: null, recibir_alertas_email: true,
  },
  { id: U.javier, email: 'javier.soto@nebula.example', rol: 'admin', discord_webhook: null, slack_webhook: null, recibir_alertas_email: true },
  { id: U.carlos, email: 'carlos.ruiz@nebula.example', rol: 'usuario', discord_webhook: null, slack_webhook: null, recibir_alertas_email: true },
  { id: U.marta, email: 'marta.gil@nebula.example', rol: 'usuario', discord_webhook: null, slack_webhook: null, recibir_alertas_email: false },
];

/** Con quién se entra en la demo según el rol elegido. */
export const USUARIO_DEMO: Record<'admin' | 'tecnico', string> = { admin: U.laura, tecnico: U.carlos };

const EMAIL: Record<keyof typeof U, string> = {
  laura: 'laura.martin@nebula.example',
  javier: 'javier.soto@nebula.example',
  carlos: 'carlos.ruiz@nebula.example',
  marta: 'marta.gil@nebula.example',
};
type Persona = keyof typeof U;

// IPs de los rangos reservados para documentación (RFC 5737)
const IP_OFICINA = '198.51.100.23';
const IP_CASA: Record<Persona, string> = { laura: '203.0.113.12', javier: '203.0.113.87', carlos: '203.0.113.140', marta: '203.0.113.201' };
export const IP_VISITANTE = '192.0.2.10';

export const SMTP_INICIAL = {
  smtp_host: 'smtp.nebula.example' as string | null,
  smtp_port: 587 as number | null,
  smtp_user: 'alertas@nebula.example' as string | null,
  smtp_from: 'SMI Nébula <alertas@nebula.example>' as string | null,
  has_password: true,
};

// -------------------------------------------------------------------
// Servidores
// -------------------------------------------------------------------
export interface Reglas {
  aviso_cpu: number;
  umbral_cpu: number;
  aviso_ram: number;
  umbral_ram: number;
  aviso_disco: number;
  umbral_disco: number;
  aviso_red: number;
  umbral_red: number;
  alerta_duracion_min: number;
  alerta_desconexion: boolean;
  anomalias_activas: boolean;
  sensibilidad: Sensibilidad;
}

export const REGLAS_POR_DEFECTO: Reglas = {
  aviso_cpu: 80, umbral_cpu: 95, aviso_ram: 85, umbral_ram: 95, aviso_disco: 85, umbral_disco: 95,
  aviso_red: 300, umbral_red: 1000, alerta_duracion_min: 5, alerta_desconexion: true, anomalias_activas: true, sensibilidad: 'media',
};

export interface ServidorDemo extends Reglas {
  id: string;
  nombre: string;
  ip_direccion: string;
  silenciado_hasta: number | null;
  acceso: string[]; // ids de usuario
  sim: Simulado;
  /** El agente está arrancado con --permitir-acciones. */
  permiteAcciones: boolean;
  so: 'linux' | 'windows';
  /** Cada cuánto llega el informe de servicios (el agente lo envía cada minuto), desfasado por servidor. */
  desfaseServicios: number;
}

const S = {
  web01: '3f6c2a91-5b7e-4d0a-9c1f-2e8b7a6d5c01',
  web02: '8b1e4d7a-2c9f-4a63-b5e0-7d1c3f9a2e02',
  db01: 'c47a9e2b-6d3f-4b18-a0c5-9e2d8b1f7a03',
  worker01: '5e9d1b3c-7a2f-4c86-9d4e-1b6a8c3f2d04',
  backup01: '2d8f6a4e-9c1b-4e57-8f3a-6c5d2e9b1a05',
  winad01: '9a3c7e5d-1f8b-4d29-b6e1-4a7f2c8d3e06',
};
type ClaveServidor = keyof typeof S;

interface DefServidor {
  clave: ClaveServidor;
  nombre: string;
  ip: string;
  reglas: Partial<Reglas>;
  acceso: Persona[];
  perfil: Perfil;
  permiteAcciones: boolean;
  so: 'linux' | 'windows';
  diasDatos: number;
}

const SERVIDORES: DefServidor[] = [
  {
    clave: 'web01', nombre: 'web-01', ip: '10.0.1.11', reglas: { alerta_duracion_min: 2 }, acceso: ['laura', 'carlos'],
    permiteAcciones: true, so: 'linux', diasDatos: 45,
    perfil: {
      semilla: 11, forma: 'oficina', cpu: { base: 9, amplitud: 36, ruido: 7 }, ram: { base: 52, amplitud: 12, ruido: 3 },
      red: { base: 16, amplitud: 6, ruido: 4 }, ramTotalMb: 8192, cron: 14,
      discos: [
        { device: '/', totalGb: 80, usadoGb: 38.5, gbDia: 0.05, logsGbDia: 0.9, os_gb: 9.6, logs_gb: 2.4 },
        { device: '/var/lib/docker', totalGb: 160, usadoGb: 88, gbDia: 0.15 },
      ],
    },
  },
  {
    clave: 'web02', nombre: 'web-02', ip: '10.0.1.12', reglas: {}, acceso: ['laura', 'carlos'],
    permiteAcciones: true, so: 'linux', diasDatos: 45,
    perfil: {
      semilla: 23, forma: 'oficina', cpu: { base: 8, amplitud: 33, ruido: 7 }, ram: { base: 57, amplitud: 11, ruido: 3 },
      red: { base: 17, amplitud: 7, ruido: 4 }, ramTotalMb: 8192, cron: 12,
      discos: [
        { device: '/', totalGb: 80, usadoGb: 36.2, gbDia: 0.05, logsGbDia: 0.8, os_gb: 9.6, logs_gb: 2.1 },
        { device: '/var/lib/docker', totalGb: 160, usadoGb: 91, gbDia: 0.15 },
      ],
    },
  },
  {
    clave: 'db01', nombre: 'db-01', ip: '10.0.2.21',
    // Duración de 60 min: la copia nocturna (02:04-02:57) pasa del aviso de CPU todas las noches, pero sus
    // 53 min son menos del 90 % de la ventana y no alerta; el mapa de lo normal la enseña en rojo
    reglas: { aviso_cpu: 75, umbral_cpu: 90, aviso_ram: 90, umbral_ram: 97, aviso_red: 200, umbral_red: 800, alerta_duracion_min: 60 },
    acceso: ['laura', 'javier', 'marta'], permiteAcciones: false, so: 'linux', diasDatos: 45,
    perfil: {
      semilla: 37, forma: 'oficina', cpu: { base: 14, amplitud: 26, ruido: 6 }, ram: { base: 72, amplitud: 8, ruido: 2 },
      red: { base: 5, amplitud: 2, ruido: 1.5 }, ramTotalMb: 32768, cron: 8,
      tareaDiaria: { desde: 2 + 4 / 60, hasta: 2 + 57 / 60, cpu: 84 },
      discos: [
        { device: '/', totalGb: 250, usadoGb: 220, gbDia: 2.4, logsGbDia: 1.5, os_gb: 8.9, db_gb: 168, logs_gb: 5.2 },
        { device: '/mnt/wal-archivo', totalGb: 1000, usadoGb: 312, gbDia: 3 },
      ],
    },
  },
  {
    clave: 'worker01', nombre: 'worker-01', ip: '10.0.3.31',
    reglas: { aviso_cpu: 90, umbral_cpu: 98, sensibilidad: 'alta' }, acceso: ['laura', 'carlos'],
    permiteAcciones: true, so: 'linux', diasDatos: 45,
    perfil: {
      semilla: 41, forma: 'noche', cpu: { base: 12, amplitud: 64, ruido: 6 }, ram: { base: 38, amplitud: 30, ruido: 3 },
      red: { base: 22, amplitud: 5, ruido: 5 }, ramTotalMb: 16384,
      discos: [{ device: '/', totalGb: 200, usadoGb: 94, gbDia: 0.3, logsGbDia: 0.6, os_gb: 11.2, logs_gb: 4.4 }],
    },
  },
  {
    clave: 'backup01', nombre: 'backup-01', ip: '10.0.4.41', reglas: { anomalias_activas: false }, acceso: ['laura', 'marta'],
    permiteAcciones: true, so: 'linux', diasDatos: 45,
    perfil: {
      semilla: 53, forma: 'noche', cpu: { base: 4, amplitud: 38, ruido: 4 }, ram: { base: 22, amplitud: 18, ruido: 2 },
      red: { base: 14, amplitud: 90, ruido: 10 }, ramTotalMb: 4096,
      discos: [
        { device: '/', totalGb: 40, usadoGb: 12.5, gbDia: 0.02, logsGbDia: 0.2, os_gb: 7.8, logs_gb: 1.1 },
        { device: '/srv/copias', totalGb: 2000, usadoGb: 1415, gbDia: 3.2 },
      ],
    },
  },
  {
    clave: 'winad01', nombre: 'win-ad-01', ip: '10.0.5.51', reglas: {}, acceso: ['laura', 'javier', 'marta'],
    permiteAcciones: false, so: 'windows', diasDatos: 38,
    perfil: {
      semilla: 67, forma: 'plana', cpu: { base: 6, amplitud: 10, ruido: 4 }, ram: { base: 61, amplitud: 8, ruido: 2 },
      red: { base: 3, amplitud: 1, ruido: 1 }, ramTotalMb: 8192,
      discos: [
        { device: 'C:\\', totalGb: 120, usadoGb: 69.5, gbDia: 0.04, logsGbDia: 0.1, os_gb: 31.5, logs_gb: 2.2 },
        { device: 'D:\\', totalGb: 500, usadoGb: 109, gbDia: 0.08 },
      ],
    },
  },
];

// -------------------------------------------------------------------
// Servicios que informa cada agente
// -------------------------------------------------------------------
export interface ServicioDemo {
  origen: Origen;
  nombre: string;
  descripcion: string | null;
  estado: EstadoServicio;
  arranque: Arranque | null;
  detalle: DetalleServicio | null;
  acciones: AccionServicio[];
}

export interface VigiladoDemo {
  id: number;
  servidor_id: string;
  origen: Origen;
  nombre: string;
  cambio_estado: number | null;
  /** Hasta que el agente no lo informe (una comprobación HTTP nueva), no tiene estado. */
  desde?: number;
}

export interface ComprobacionDemo {
  id: number;
  servidor_id: string;
  nombre: string;
  url: string;
  codigo_esperado: number | null;
  latencia_max_ms: number | null;
}

const TODAS: AccionServicio[] = ['reiniciar', 'parar', 'arrancar'];
// Como el agente: ssh y similares nunca se gestionan desde el panel; en Windows solo se vigila
const INTOCABLES = new Set(['ssh', 'systemd-timesyncd', 'k3s', 'containerd', 'docker']);

const sis = (nombre: string, descripcion: string, estado: EstadoServicio = 'activo', arranque: Arranque = 'automatico'): ServicioDemo =>
  ({ origen: 'sistema', nombre, descripcion, estado, arranque, detalle: null, acciones: [] });

const doc = (proyecto: string, nombre: string, imagen: string, detalle: DetalleServicio = {}, estado: EstadoServicio = 'activo'): ServicioDemo => ({
  origen: 'docker', nombre, descripcion: `Compose «${proyecto}» · ${imagen}`, estado, arranque: null,
  detalle: { imagen, en_marcha: 1, total: 1, reinicios: 0, ...detalle }, acciones: [],
});

const k8s = (espacio: string, tipo: 'deployment' | 'statefulset' | 'daemonset', nombre: string, imagen: string, replicas: number): ServicioDemo => ({
  origen: 'kubernetes', nombre: `${espacio}/${tipo}/${nombre}`,
  descripcion: `${{ deployment: 'Deployment', statefulset: 'StatefulSet', daemonset: 'DaemonSet' }[tipo]} · ${imagen}`,
  estado: 'activo', arranque: null, detalle: { listas: replicas, deseadas: replicas, reinicios: 0, imagen }, acciones: [],
});

const http = (nombre: string, codigo: number, latencia: number): ServicioDemo =>
  ({ origen: 'http', nombre, descripcion: null, estado: 'activo', arranque: null, detalle: { codigo, latencia_ms: latencia }, acciones: [] });

const COMPROBACIONES: Omit<ComprobacionDemo, 'id'>[] = [
  { servidor_id: S.web01, nombre: 'Tienda · /health', url: 'https://tienda.nebula.example/health', codigo_esperado: 200, latencia_max_ms: 1000 },
  { servidor_id: S.web02, nombre: 'API · /v1/estado', url: 'https://api.nebula.example/v1/estado', codigo_esperado: null, latencia_max_ms: 500 },
];

function catalogo(clave: ClaveServidor): { servicios: ServicioDemo[]; vigilados: [Origen, string][] } {
  const linuxBase = [
    sis('ssh', 'OpenBSD Secure Shell server'),
    sis('cron', 'Regular background program processing daemon'),
    sis('rsyslog', 'System Logging Service'),
    sis('systemd-timesyncd', 'Network Time Synchronization'),
    sis('unattended-upgrades', 'Unattended Upgrades Shutdown'),
  ];
  switch (clave) {
    case 'web01':
    case 'web02': {
      const web01 = clave === 'web01';
      return {
        servicios: [
          sis('nginx', 'A high performance web server and a reverse proxy server'),
          sis('docker', 'Docker Application Container Engine'),
          sis('containerd', 'containerd container runtime'),
          sis('fail2ban', 'Fail2Ban Service'),
          sis('ufw', 'Uncomplicated firewall'),
          sis('apport', 'LSB: automatic crash report generation', 'detenido', 'deshabilitado'),
          ...linuxBase,
          doc('tienda', 'tienda-web', 'nebula/tienda-web:2.8.1', { en_marcha: 2, total: 2, salud: 'healthy' }),
          web01
            ? doc('tienda', 'api-pedidos', 'nebula/api-pedidos:1.14.0', { en_marcha: 2, total: 2, salud: 'healthy' })
            : doc('tienda', 'api-pedidos', 'nebula/api-pedidos:1.14.0', { en_marcha: 2, total: 2, reinicios: 3, salud: 'unhealthy' }, 'degradado'),
          doc('tienda', 'redis', 'redis:7.4-alpine'),
          ...(web01
            ? [doc('tienda', 'worker-correo', 'nebula/worker-correo:1.3.2',
                { en_marcha: 0, reinicios: 5, codigo_salida: 137, motivo: 'sin memoria (OOMKilled)' }, 'fallido')]
            : []),
          web01 ? http('Tienda · /health', 200, 84) : http('API · /v1/estado', 200, 121),
        ],
        vigilados: [
          ['sistema', 'nginx'], ['sistema', 'docker'], ['docker', 'tienda-web'], ['docker', 'api-pedidos'],
          ...(web01 ? [['docker', 'worker-correo'] as [Origen, string]] : []),
          ['http', web01 ? 'Tienda · /health' : 'API · /v1/estado'],
        ],
      };
    }
    case 'db01':
      return {
        servicios: [
          sis('postgresql', 'PostgreSQL RDBMS'),
          sis('postgresql@16-main', 'PostgreSQL Cluster 16-main'),
          sis('pgbouncer', 'connection pooler for PostgreSQL'),
          sis('prometheus-postgres-exporter', 'Prometheus exporter for PostgreSQL server metrics'),
          sis('chrony', 'chrony, an NTP client/server'),
          ...linuxBase.filter((s) => s.nombre !== 'systemd-timesyncd'),
        ],
        vigilados: [['sistema', 'postgresql@16-main'], ['sistema', 'pgbouncer'], ['sistema', 'cron']],
      };
    case 'worker01':
      return {
        servicios: [
          sis('k3s', 'Lightweight Kubernetes'),
          ...linuxBase,
          k8s('produccion', 'deployment', 'facturacion', 'nebula/facturacion:3.2.0', 3),
          k8s('produccion', 'deployment', 'seguimiento-envios', 'nebula/seguimiento:1.9.4', 2),
          k8s('produccion', 'statefulset', 'rabbitmq', 'rabbitmq:3.13-management', 1),
          k8s('produccion', 'daemonset', 'fluent-bit', 'fluent/fluent-bit:3.1', 1),
          k8s('monitorizacion', 'deployment', 'grafana', 'grafana/grafana:11.3.0', 1),
        ],
        vigilados: [
          ['sistema', 'k3s'], ['kubernetes', 'produccion/deployment/facturacion'],
          ['kubernetes', 'produccion/deployment/seguimiento-envios'], ['kubernetes', 'produccion/statefulset/rabbitmq'],
        ],
      };
    case 'backup01':
      return {
        servicios: [
          sis('borgmatic', 'borgmatic backup'),
          sis('nfs-server', 'NFS server and services'),
          sis('smartmontools', 'Self Monitoring and Reporting Technology (SMART) Daemon'),
          ...linuxBase,
        ],
        vigilados: [['sistema', 'borgmatic'], ['sistema', 'nfs-server'], ['sistema', 'smartmontools']],
      };
    case 'winad01':
      return {
        servicios: [
          sis('NTDS', 'Servicios de dominio de Active Directory'),
          sis('DNS', 'Servidor DNS'),
          sis('Netlogon', 'Net Logon'),
          sis('W32Time', 'Hora de Windows'),
          sis('DFSR', 'Replicación DFS'),
          sis('WinRM', 'Administración remota de Windows (WS-Management)'),
          sis('Spooler', 'Cola de impresión', 'detenido', 'deshabilitado'),
          sis('wuauserv', 'Windows Update', 'detenido', 'manual'),
          sis('BITS', 'Servicio de transferencia inteligente en segundo plano (BITS)', 'detenido', 'manual'),
        ],
        vigilados: [['sistema', 'NTDS'], ['sistema', 'DNS'], ['sistema', 'Netlogon'], ['sistema', 'W32Time'], ['sistema', 'DFSR']],
      };
  }
}

/** Acciones que el agente admite sobre un servicio (como agente/smi_agente/acciones.py). */
export function accionesDe(servicio: Pick<ServicioDemo, 'origen' | 'nombre'>, permiteAcciones: boolean): AccionServicio[] {
  if (!permiteAcciones || servicio.origen === 'http') return [];
  if (servicio.origen === 'sistema' && INTOCABLES.has(servicio.nombre)) return [];
  if (servicio.origen === 'kubernetes') return servicio.nombre.includes('/daemonset/') ? ['reiniciar'] : [...TODAS];
  return [...TODAS];
}

// -------------------------------------------------------------------
// Alertas, acciones y auditoría
// -------------------------------------------------------------------
export interface AlertaDemo {
  id: number;
  servidor_id: string;
  clave: string;
  tipo: 'umbral' | 'anomalia' | 'servicio' | 'conexion';
  gravedad: GravedadAlerta;
  mensaje: string;
  valor: number | null;
  limite: number | null;
  tiempo: number;
  /** Cuándo se abrió (el problema tiene que mantenerse un tiempo antes de alertar). */
  visible: number;
  resuelta_en: number | null;
  resolucion: 'automatica' | 'manual' | 'sin_vigilancia' | null;
  /** Se resolverá sola en ese momento (el incidente termina durante la visita). */
  finProgramado: number | null;
  reconocida_por: string | null;
  reconocida_en: number | null;
  silenciada: boolean;
}

export interface AccionDemo {
  id: number;
  servidor_id: string;
  origen: Origen;
  nombre: string;
  accion: AccionServicio;
  estado: EstadoAccion;
  resultado: string | null;
  usuario_email: string;
  creada: number;
  enviada: number | null;
  terminada: number | null;
}

export interface AuditoriaDemo {
  id: number;
  momento: number;
  usuario_email: string | null;
  accion: string;
  objetivo_tipo: string | null;
  objetivo_id: string | null;
  objetivo_nombre: string | null;
  detalle: string;
  cambios: { campo: string; antes: unknown; despues: unknown }[] | null;
  ip: string | null;
}

export interface Escenario {
  ancla: number;
  usuarios: UsuarioDemo[];
  servidores: ServidorDemo[];
  servicios: Map<string, ServicioDemo[]>;
  vigilados: VigiladoDemo[];
  comprobaciones: ComprobacionDemo[];
  alertas: AlertaDemo[];
  acciones: AccionDemo[];
  auditoria: AuditoriaDemo[];
}

const NOMBRE_METRICA: Record<string, string> = { cpu: 'CPU', ram: 'RAM', disco: 'Disco', red: 'Latencia de red' };
const UNIDAD: Record<string, string> = { cpu: '%', ram: '%', disco: '%', red: 'ms' };
const fmt = (metrica: string, v: number) => `${Math.round(v)} ${UNIDAD[metrica]}`;

export function mensajeUmbral(metrica: string, nivel: GravedadAlerta, media: number, limite: number, minutos: number): string {
  const nombreLimite = nivel === 'critico' ? 'límite crítico' : 'límite de aviso';
  const medida = metrica === 'red' ? `${NOMBRE_METRICA[metrica]} de ${fmt(metrica, media)}` : `${NOMBRE_METRICA[metrica]} al ${fmt(metrica, media)}`;
  return `${medida} durante ${minutos} min (${nombreLimite}: ${fmt(metrica, limite)})`;
}

const DESCRIPCION_ESTADO: Record<string, string> = {
  fallido: 'ha fallado', degradado: 'está degradado', detenido: 'se ha detenido', no_encontrado: 'ya no existe en el servidor',
};
export const etiquetaServicio = (origen: Origen, nombre: string) => (origen === 'sistema' ? nombre : `[${origen}] ${nombre}`);
export const mensajeServicio = (origen: Origen, nombre: string, estado: string, anterior: string | null) =>
  `Servicio vigilado ${etiquetaServicio(origen, nombre)} ${DESCRIPCION_ESTADO[estado]}${anterior ? ` (antes: ${anterior})` : ''}`;

type Incidente =
  | { tipo: 'umbral'; srv: ClaveServidor; metrica: MetricaSimulada; dias: number; hora: number; minutos: number; objetivo: number;
      gravedad: GravedadAlerta; reconoce?: [Persona, number]; manual?: Persona; accion?: [Persona, Origen, string, AccionServicio, string] }
  | { tipo: 'anomalia'; srv: ClaveServidor; metrica: MetricaSimulada; dias: number; hora: number; minutos: number; reconoce?: [Persona, number] }
  | { tipo: 'servicio'; srv: ClaveServidor; origen: Origen; nombre: string; estado: 'fallido' | 'detenido' | 'degradado'; dias: number;
      hora: number; minutos: number; reconoce?: [Persona, number]; manual?: Persona; accion?: [Persona, AccionServicio, string] }
  | { tipo: 'corte'; srv: ClaveServidor; dias: number; hora: number; minutos: number; silenciada?: boolean };

// Lo que pasó en el último mes (días atrás y hora peninsular de inicio)
const HISTORIA: Incidente[] = [
  { tipo: 'umbral', srv: 'web01', metrica: 'cpu', dias: 27, hora: 11.4, minutos: 22, objetivo: 89, gravedad: 'aviso' },
  { tipo: 'umbral', srv: 'web01', metrica: 'red', dias: 19, hora: 12.1, minutos: 14, objetivo: 430, gravedad: 'aviso', reconoce: ['carlos', 4],
    accion: ['carlos', 'sistema', 'nginx', 'reiniciar', 'systemctl restart nginx.service: correcto'] },
  { tipo: 'umbral', srv: 'web01', metrica: 'cpu', dias: 12, hora: 10.8, minutos: 35, objetivo: 97, gravedad: 'critico', reconoce: ['carlos', 3], manual: 'carlos',
    accion: ['carlos', 'docker', 'tienda-web', 'reiniciar', 'docker restart: 2 contenedores'] },
  { tipo: 'umbral', srv: 'web01', metrica: 'cpu', dias: 5, hora: 17.3, minutos: 9, objetivo: 86, gravedad: 'aviso' },
  { tipo: 'umbral', srv: 'web01', metrica: 'ram', dias: 2, hora: 9.7, minutos: 18, objetivo: 88, gravedad: 'aviso' },
  { tipo: 'umbral', srv: 'web02', metrica: 'ram', dias: 24, hora: 15.2, minutos: 41, objetivo: 91, gravedad: 'aviso', reconoce: ['javier', 9], manual: 'javier',
    accion: ['javier', 'docker', 'api-pedidos', 'reiniciar', 'docker restart: 2 contenedores'] },
  { tipo: 'servicio', srv: 'web02', origen: 'docker', nombre: 'api-pedidos', estado: 'fallido', dias: 16, hora: 3.2, minutos: 6 },
  { tipo: 'umbral', srv: 'web02', metrica: 'red', dias: 8, hora: 20.5, minutos: 7, objetivo: 1150, gravedad: 'critico' },
  // db-01 solo alerta si dura más de 60 min (su regla)
  { tipo: 'umbral', srv: 'db01', metrica: 'cpu', dias: 26, hora: 10.2, minutos: 75, objetivo: 93, gravedad: 'critico', reconoce: ['marta', 5] },
  { tipo: 'umbral', srv: 'db01', metrica: 'cpu', dias: 14, hora: 11.6, minutos: 85, objetivo: 82, gravedad: 'aviso' },
  { tipo: 'corte', srv: 'db01', dias: 4, hora: 3.15, minutos: 7, silenciada: true },
  { tipo: 'umbral', srv: 'worker01', metrica: 'cpu', dias: 21, hora: 2.3, minutos: 12, objetivo: 99, gravedad: 'critico' },
  { tipo: 'anomalia', srv: 'worker01', metrica: 'cpu', dias: 10, hora: 15.5, minutos: 26, reconoce: ['carlos', 12] },
  { tipo: 'servicio', srv: 'worker01', origen: 'kubernetes', nombre: 'produccion/deployment/facturacion', estado: 'degradado', dias: 6, hora: 9.1,
    minutos: 32, reconoce: ['carlos', 6], accion: ['carlos', 'reiniciar', 'rollout restart lanzado: los pods se renuevan poco a poco'] },
  { tipo: 'anomalia', srv: 'worker01', metrica: 'red', dias: 3, hora: 13.9, minutos: 15 },
  { tipo: 'umbral', srv: 'backup01', metrica: 'red', dias: 17, hora: 2.6, minutos: 20, objetivo: 380, gravedad: 'aviso' },
  { tipo: 'corte', srv: 'backup01', dias: 13, hora: 14.0, minutos: 23 },
  { tipo: 'umbral', srv: 'backup01', metrica: 'red', dias: 9, hora: 2.4, minutos: 26, objetivo: 450, gravedad: 'aviso', reconoce: ['marta', 7 * 60] },
  { tipo: 'umbral', srv: 'winad01', metrica: 'ram', dias: 22, hora: 8.6, minutos: 30, objetivo: 90, gravedad: 'aviso' },
  { tipo: 'servicio', srv: 'winad01', origen: 'sistema', nombre: 'DNS', estado: 'detenido', dias: 11, hora: 7.9, minutos: 4 },
];

// web-01 tenía otras reglas hasta que Laura las cambió hace 9 días (consta en la auditoría)
const CAMBIO_REGLAS_WEB01 = { dias: 9, hora: 16.4 };

/** Crea el estado inicial de la demo respecto al momento `ancla`. */
export function crearEscenario(ancla: number): Escenario {
  ancla = Math.floor(ancla / SEG) * SEG;
  const cambioReglasWeb01 = enMadrid(ancla, CAMBIO_REGLAS_WEB01.dias, CAMBIO_REGLAS_WEB01.hora);

  // Servidores con sus simuladores
  const servidores: ServidorDemo[] = SERVIDORES.map((def, i) => ({
    ...REGLAS_POR_DEFECTO,
    ...def.reglas,
    id: S[def.clave],
    nombre: def.nombre,
    ip_direccion: def.ip,
    silenciado_hasta: null,
    acceso: def.acceso.map((p) => U[p]),
    permiteAcciones: def.permiteAcciones,
    so: def.so,
    desfaseServicios: (i * 9 + 4) * SEG,
    sim: { id: S[def.clave], ancla, perfil: def.perfil, picos: [], desde: ancla - def.diasDatos * DIA, hasta: null, cortes: [] },
  }));
  const servidor = (clave: ClaveServidor) => servidores.find((s) => s.id === S[clave])!;
  const reglasEn = (srv: ServidorDemo, t: number): Reglas =>
    srv.id === S.web01 && t < cambioReglasWeb01 ? { ...srv, aviso_cpu: 85, alerta_duracion_min: 5 } : srv;

  // Servicios
  const servicios = new Map<string, ServicioDemo[]>();
  const vigilados: VigiladoDemo[] = [];
  for (const def of SERVIDORES) {
    const srv = servidor(def.clave);
    const { servicios: lista, vigilados: elegidos } = catalogo(def.clave);
    servicios.set(srv.id, lista.map((s) => ({ ...s, acciones: def.so === 'windows' ? [] : accionesDe(s, srv.permiteAcciones) })));
    for (const [origen, nombre] of elegidos) {
      vigilados.push({ id: vigilados.length + 1, servidor_id: srv.id, origen, nombre, cambio_estado: ancla - (def.diasDatos - 1) * DIA });
    }
  }
  const comprobaciones: ComprobacionDemo[] = COMPROBACIONES.map((c, i) => ({ ...c, id: i + 1 }));

  const alertas: Omit<AlertaDemo, 'id'>[] = [];
  const acciones: Omit<AccionDemo, 'id'>[] = [];
  const auditoria: Omit<AuditoriaDemo, 'id'>[] = [];
  const objetivoServidor = (srv: ServidorDemo) => ({ objetivo_tipo: 'servidor', objetivo_id: srv.id, objetivo_nombre: srv.nombre });
  const ipDe = (persona: Persona, t: number) => {
    const { hora, finde } = horaMadrid(t);
    return !finde && hora >= 7.5 && hora < 19 ? IP_OFICINA : IP_CASA[persona];
  };

  const mediaEn = (srv: ServidorDemo, metrica: MetricaSimulada, desde: number, hasta: number) => {
    let suma = 0;
    for (let k = 0; k < 6; k++) suma += valor(srv.sim, metrica, desde + ((hasta - desde) * (k + 0.5)) / 6, 30 * SEG);
    return Math.round((suma / 6) * 100) / 100;
  };

  const registrarAccion = (srv: ServidorDemo, persona: Persona, origen: Origen, nombre: string, accion: AccionServicio, resultado: string, creada: number) => {
    acciones.push({
      servidor_id: srv.id, origen, nombre, accion, estado: 'completada', resultado, usuario_email: EMAIL[persona],
      creada, enviada: creada + 3 * SEG, terminada: creada + 7 * SEG,
    });
    auditoria.push({
      momento: creada, usuario_email: EMAIL[persona], accion: 'servicio.accion', ...objetivoServidor(srv),
      detalle: `Pidió ${accion} ${etiquetaServicio(origen, nombre)}`, cambios: null, ip: ipDe(persona, creada),
    });
  };

  const anadirAlerta = (srv: ServidorDemo, alerta: Omit<AlertaDemo, 'id' | 'servidor_id' | 'reconocida_por' | 'reconocida_en' | 'silenciada'>,
    extra: { reconoce?: [Persona, number]; manual?: Persona; silenciada?: boolean } = {}) => {
    const completa: Omit<AlertaDemo, 'id'> = { ...alerta, servidor_id: srv.id, reconocida_por: null, reconocida_en: null, silenciada: Boolean(extra.silenciada) };
    if (extra.reconoce) {
      const [persona, minutos] = extra.reconoce;
      completa.reconocida_por = EMAIL[persona];
      completa.reconocida_en = completa.visible + minutos * MIN;
    }
    if (extra.manual) {
      completa.resolucion = 'manual';
      if (!completa.reconocida_por) {
        completa.reconocida_por = EMAIL[extra.manual];
        completa.reconocida_en = completa.resuelta_en;
      }
    }
    alertas.push(completa);
  };

  // Incidentes pasados
  for (const inc of HISTORIA) {
    const srv = servidor(inc.srv);
    const inicio = enMadrid(ancla, inc.dias, inc.hora);
    const fin = inicio + inc.minutos * MIN;
    if (fin > ancla - 30 * MIN) continue;
    const reglas = reglasEn(srv, inicio);

    if (inc.tipo === 'umbral') {
      srv.sim.picos.push({ metrica: inc.metrica, inicio, fin, objetivo: inc.objetivo });
      const clave = inc.metrica === 'red' ? 'red' : inc.metrica;
      const limite = inc.gravedad === 'critico' ? reglas[`umbral_${clave}`] : reglas[`aviso_${clave}`];
      const ventana = reglas.alerta_duracion_min * MIN;
      const media = mediaEn(srv, inc.metrica, inicio, inicio + ventana);
      const resueltaEn = inc.manual ? fin : fin + 40 * SEG;
      anadirAlerta(srv, {
        clave, tipo: 'umbral', gravedad: inc.gravedad, mensaje: mensajeUmbral(clave, inc.gravedad, media, limite, reglas.alerta_duracion_min),
        valor: media, limite, tiempo: inicio, visible: inicio + ventana, resuelta_en: resueltaEn, resolucion: 'automatica', finProgramado: null,
      }, inc);
      if (inc.accion) {
        const [persona, origen, nombre, accion, resultado] = inc.accion;
        registrarAccion(srv, persona, origen, nombre, accion, resultado, fin - 2 * MIN);
      }
    } else if (inc.tipo === 'anomalia') {
      const f = franja(inicio);
      const b = banda(srv.sim, inc.metrica, f, inicio);
      const limite = limiteNormal(inc.metrica, b, reglas.sensibilidad);
      const aviso = reglas[`aviso_${inc.metrica}`];
      if (b.estado !== 'lista' || limite + 8 >= aviso) continue;
      const objetivo = limite + 0.55 * (aviso - limite);
      srv.sim.picos.push({ metrica: inc.metrica, inicio, fin, objetivo });
      const media = mediaEn(srv, inc.metrica, inicio, inicio + 10 * MIN);
      anadirAlerta(srv, {
        clave: inc.metrica, tipo: 'anomalia', gravedad: 'aviso',
        mensaje: `${NOMBRE_METRICA[inc.metrica]} inusual para la hora: ${fmt(inc.metrica, media)} de media en 10 min (lo normal ${describirFranja(f)}: hasta ${fmt(inc.metrica, b.q95)})`,
        valor: media, limite, tiempo: inicio, visible: inicio + 10 * MIN, resuelta_en: fin + 40 * SEG, resolucion: 'automatica', finProgramado: null,
      }, inc);
    } else if (inc.tipo === 'servicio') {
      const resueltaEn = fin;
      anadirAlerta(srv, {
        clave: `servicio:${inc.origen}:${inc.nombre}`, tipo: 'servicio', gravedad: inc.estado === 'degradado' ? 'aviso' : 'critico',
        mensaje: mensajeServicio(inc.origen, inc.nombre, inc.estado, 'activo'), valor: null, limite: null,
        tiempo: inicio, visible: inicio + 30 * SEG, resuelta_en: resueltaEn, resolucion: 'automatica', finProgramado: null,
      }, inc);
      if (inc.accion) {
        const [persona, accion, resultado] = inc.accion;
        registrarAccion(srv, persona, inc.origen, inc.nombre, accion, resultado, fin - 90 * SEG);
      }
    } else {
      srv.sim.cortes.push([inicio, fin]);
      anadirAlerta(srv, {
        clave: 'conexion', tipo: 'conexion', gravedad: 'critico', mensaje: 'El agente ha dejado de enviar datos', valor: null, limite: null,
        tiempo: inicio, visible: inicio + 2.5 * MIN, resuelta_en: fin + 5 * SEG, resolucion: 'automatica', finProgramado: null,
      }, inc);
    }
  }

  // Lo que está pasando al entrar
  const backup = servidor('backup01');
  backup.sim.hasta = ancla - 47 * MIN;
  anadirAlerta(backup, {
    clave: 'conexion', tipo: 'conexion', gravedad: 'critico', mensaje: 'El agente ha dejado de enviar datos', valor: null, limite: null,
    tiempo: backup.sim.hasta, visible: backup.sim.hasta + 2.5 * MIN, resuelta_en: null, resolucion: null, finProgramado: null,
  });

  const web01 = servidor('web01');
  const caidaCorreo = ancla - 34 * MIN;
  anadirAlerta(web01, {
    clave: 'servicio:docker:worker-correo', tipo: 'servicio', gravedad: 'critico',
    mensaje: mensajeServicio('docker', 'worker-correo', 'fallido', 'activo'), valor: null, limite: null,
    tiempo: caidaCorreo, visible: caidaCorreo + 30 * SEG, resuelta_en: null, resolucion: null, finProgramado: null,
  });

  const web02 = servidor('web02');
  const degradacion = ancla - 18 * MIN;
  anadirAlerta(web02, {
    clave: 'servicio:docker:api-pedidos', tipo: 'servicio', gravedad: 'aviso',
    mensaje: mensajeServicio('docker', 'api-pedidos', 'degradado', 'activo'), valor: null, limite: null,
    tiempo: degradacion, visible: degradacion + 30 * SEG, resuelta_en: null, resolucion: null, finProgramado: null,
  });

  // Disco de db-01: crece poco a poco y pasó el aviso hace unos días
  const db = servidor('db01');
  let cruce = ancla;
  while (cruce > ancla - 10 * DIA && (discos(db.sim, cruce - 10 * MIN)[0]?.usage_pct ?? 0) >= db.aviso_disco) cruce -= 10 * MIN;
  const usoActual = discos(db.sim, ancla)[0]?.usage_pct ?? 0;
  if (usoActual >= db.aviso_disco) {
    anadirAlerta(db, {
      clave: 'disco', tipo: 'umbral', gravedad: 'aviso', mensaje: mensajeUmbral('disco', 'aviso', usoActual, db.aviso_disco, db.alerta_duracion_min),
      valor: usoActual, limite: db.aviso_disco, tiempo: cruce, visible: cruce + db.alerta_duracion_min * MIN,
      resuelta_en: null, resolucion: null, finProgramado: null,
    }, { reconoce: ['marta', Math.min(20 * 60, Math.floor((ancla - cruce) / MIN / 2))] });
  }

  // worker-01: CPU inusual para esta hora (solo si a esta hora hay margen entre lo normal y el aviso)
  const worker = servidor('worker01');
  const inicioAnomalia = ancla - 16 * MIN;
  const f = franja(inicioAnomalia);
  const b = banda(worker.sim, 'cpu', f, inicioAnomalia);
  const limite = limiteNormal('cpu', b, worker.sensibilidad);
  if (b.estado === 'lista' && limite + 8 < worker.aviso_cpu) {
    const objetivo = limite + 0.55 * (worker.aviso_cpu - limite);
    worker.sim.picos.push({ metrica: 'cpu', inicio: inicioAnomalia, fin: ancla + 22 * MIN, objetivo });
    const media = mediaEn(worker, 'cpu', inicioAnomalia, inicioAnomalia + 10 * MIN);
    anadirAlerta(worker, {
      clave: 'cpu', tipo: 'anomalia', gravedad: 'aviso',
      mensaje: `CPU inusual para la hora: ${fmt('cpu', media)} de media en 10 min (lo normal ${describirFranja(f)}: hasta ${fmt('cpu', b.q95)})`,
      valor: media, limite, tiempo: inicioAnomalia, visible: inicioAnomalia + 10 * MIN,
      resuelta_en: null, resolucion: null, finProgramado: ancla + 22 * MIN + 40 * SEG,
    });
  }

  // Durante la visita: un pico de CPU en web-01 que abre un aviso a los ~3 min y se resuelve solo
  const inicioPico = ancla + 40 * SEG;
  const finPico = ancla + 6 * MIN;
  web01.sim.picos.push({ metrica: 'cpu', inicio: inicioPico, fin: finPico, objetivo: 91 });
  const mediaPico = mediaEn(web01, 'cpu', inicioPico, inicioPico + web01.alerta_duracion_min * MIN);
  anadirAlerta(web01, {
    clave: 'cpu', tipo: 'umbral', gravedad: 'aviso', mensaje: mensajeUmbral('cpu', 'aviso', mediaPico, web01.aviso_cpu, web01.alerta_duracion_min),
    valor: mediaPico, limite: web01.aviso_cpu, tiempo: inicioPico, visible: inicioPico + web01.alerta_duracion_min * MIN,
    resuelta_en: null, resolucion: null, finProgramado: finPico + 40 * SEG,
  });

  // win-ad-01 en mantenimiento: Javier silenció sus avisos hace una hora
  const winad = servidor('winad01');
  winad.silenciado_hasta = ancla + 2 * HORA;

  // Estado de los servicios según los incidentes en curso
  for (const v of vigilados) {
    const srv = servidores.find((s) => s.id === v.servidor_id)!;
    const activa = alertas.find((a) => a.servidor_id === v.servidor_id && a.clave === `servicio:${v.origen}:${v.nombre}` && a.resuelta_en === null);
    const ultimaResuelta = alertas
      .filter((a) => a.servidor_id === v.servidor_id && a.clave === `servicio:${v.origen}:${v.nombre}` && a.resuelta_en !== null)
      .sort((a, b2) => (b2.resuelta_en ?? 0) - (a.resuelta_en ?? 0))[0];
    if (activa) v.cambio_estado = activa.tiempo;
    else if (ultimaResuelta?.resuelta_en) v.cambio_estado = ultimaResuelta.resuelta_en;
    if (srv.id === S.backup01) v.cambio_estado = Math.min(v.cambio_estado ?? ancla, ancla - 6 * DIA);
  }

  // Auditoría: altas, cambios de configuración, informes e inicios de sesión
  const en = (dias: number, hora: number) => enMadrid(ancla, dias, hora);
  const nota = (persona: Persona | null, momento: number, accion: string, detalle: string,
    extra: Partial<Omit<AuditoriaDemo, 'id' | 'momento' | 'accion' | 'detalle'>> = {}) => {
    if (momento >= ancla) return;
    auditoria.push({
      momento, usuario_email: persona ? EMAIL[persona] : null, accion, detalle, objetivo_tipo: null, objetivo_id: null,
      objetivo_nombre: null, cambios: null, ip: persona ? ipDe(persona, momento) : null, ...extra,
    });
  };
  const deUsuario = (persona: Persona) => ({ objetivo_tipo: 'usuario', objetivo_id: U[persona], objetivo_nombre: EMAIL[persona] });

  nota(null, en(46, 10.2), 'empresa.crear', `Alta de la empresa con el administrador ${EMAIL.laura}`, {
    usuario_email: 'Plataforma (clave maestra)', objetivo_tipo: 'empresa', objetivo_id: EMPRESA.id, objetivo_nombre: EMPRESA.nombre,
  });
  nota('laura', en(46, 10.6), 'usuario.crear', `Alta de ${EMAIL.javier} como admin`, deUsuario('javier'));
  nota('laura', en(46, 10.7), 'usuario.crear', `Alta de ${EMAIL.carlos} como usuario`, deUsuario('carlos'));
  SERVIDORES.forEach((def, i) => {
    const srv = servidor(def.clave);
    nota('laura', en(def.diasDatos, 11 + i * 0.3), 'servidor.crear', `Alta del servidor ${srv.nombre} (${srv.ip_direccion})`, objetivoServidor(srv));
    const tecnicos = def.acceso.filter((p) => p !== 'laura').map((p) => EMAIL[p]).sort();
    if (tecnicos.length) {
      const despues = [...tecnicos, EMAIL.laura].sort();
      nota('laura', en(def.diasDatos, 11.1 + i * 0.3), 'servidor.tecnicos', `Cambió quién puede ver el servidor (${despues.length} usuarios)`, {
        ...objetivoServidor(srv), cambios: [{ campo: 'Con acceso', antes: EMAIL.laura, despues: despues.join(', ') }],
      });
    }
  });
  nota('laura', en(40, 12.3), 'empresa.smtp', 'Cambió la configuración de correo de la empresa', {
    objetivo_tipo: 'empresa', objetivo_id: EMPRESA.id, objetivo_nombre: EMPRESA.nombre,
    cambios: [
      { campo: 'Servidor SMTP', antes: null, despues: SMTP_INICIAL.smtp_host },
      { campo: 'Puerto SMTP', antes: null, despues: SMTP_INICIAL.smtp_port },
      { campo: 'Usuario SMTP', antes: null, despues: SMTP_INICIAL.smtp_user },
      { campo: 'Remitente', antes: null, despues: SMTP_INICIAL.smtp_from },
      { campo: 'Contraseña SMTP', antes: null, despues: '(oculto)' },
    ],
  });
  nota('laura', en(31, 9.4), 'usuario.crear', `Alta de ${EMAIL.marta} como usuario`, deUsuario('marta'));
  nota('laura', en(28, 16.1), 'comprobacion.crear', `Comprobación «${COMPROBACIONES[0].nombre}» de ${COMPROBACIONES[0].url}`, objetivoServidor(web01));
  nota('laura', en(27, 9.8), 'comprobacion.crear', `Comprobación «${COMPROBACIONES[1].nombre}» de ${COMPROBACIONES[1].url}`, objetivoServidor(web02));
  nota('javier', en(25, 12.5), 'servicios.vigilados', 'Empezó a vigilar 2 servicios', {
    ...objetivoServidor(worker),
    cambios: [
      { campo: '[kubernetes] produccion/deployment/seguimiento-envios', antes: 'no vigilado', despues: 'vigilado' },
      { campo: '[kubernetes] produccion/statefulset/rabbitmq', antes: 'no vigilado', despues: 'vigilado' },
    ],
  });
  nota('carlos', en(18, 8.3), 'cuenta.password', 'Cambió su contraseña; sus demás sesiones se cerraron');
  nota('carlos', en(16, 8.05), 'sesion.fallido', 'Contraseña incorrecta', deUsuario('carlos'));
  nota('carlos', en(12, 12.0), 'informe.servidor', 'Informe del servidor (últimas 24 horas)', objetivoServidor(web01));
  nota('laura', en(CAMBIO_REGLAS_WEB01.dias, CAMBIO_REGLAS_WEB01.hora), 'servidor.reglas', 'Cambió 2 reglas de alerta', {
    ...objetivoServidor(web01),
    cambios: [{ campo: 'CPU · aviso (%)', antes: 85, despues: 80 }, { campo: 'Minutos para alertar', antes: 5, despues: 2 }],
  });
  nota('laura', en(7, 11.2), 'servidor.reglas', 'Cambió 1 regla de alerta', {
    ...objetivoServidor(worker), cambios: [{ campo: 'Sensibilidad', antes: 'media', despues: 'alta' }],
  });
  nota('marta', en(5, 13.1), 'informe.servidor', 'Informe del servidor (últimos 30 días)', objetivoServidor(db));
  nota('laura', en(2, 18.4), 'cuenta.avisos', 'Cambió sus canales de aviso', {
    ...deUsuario('laura'), cambios: [{ campo: 'Webhook de Discord', antes: null, despues: '(oculto)' }],
  });
  for (const dias of [22, 15, 8, 1]) {
    nota('laura', en(dias, 9.5), 'informe.general', 'Informe general (últimos 7 días, 6 servidores)');
  }
  const silencio = ancla - HORA;
  nota('javier', silencio, 'servidor.silencio', `Notificaciones silenciadas durante ${textoDuracion(silencio, winad.silenciado_hasta)}`, objetivoServidor(winad));

  // Inicios de sesión de cada día laborable
  for (let dias = 32; dias >= 0; dias--) {
    const dia = en(dias, 12);
    if (!esLaborable(dia)) continue;
    const r = (k: number) => aleatorio(dias * 13 + k, 991);
    nota('carlos', en(dias, 7.9 + r(1) * 0.5), 'sesion.inicio', 'Inició sesión en el panel', deUsuario('carlos'));
    if (dias <= 31) nota('marta', en(dias, 8.3 + r(2) * 0.6), 'sesion.inicio', 'Inició sesión en el panel', deUsuario('marta'));
    if (r(3) < 0.65) nota('laura', en(dias, 9 + r(4) * 0.8), 'sesion.inicio', 'Inició sesión en el panel', deUsuario('laura'));
    if (r(5) < 0.3) nota('javier', en(dias, 10.5 + r(6) * 2), 'sesion.inicio', 'Inició sesión en el panel', deUsuario('javier'));
  }

  // Reconocimientos y resoluciones a mano de las alertas (con su número definitivo)
  alertas.sort((a, b2) => a.tiempo - b2.tiempo);
  const alertasConId: AlertaDemo[] = alertas.map((a, i) => ({ ...a, id: i + 1 }));
  for (const a of alertasConId) {
    if (a.visible >= ancla) continue;
    const srv = servidores.find((s) => s.id === a.servidor_id)!;
    const persona = (Object.keys(EMAIL) as Persona[]).find((p) => EMAIL[p] === a.reconocida_por);
    if (persona && a.reconocida_en && !(a.resolucion === 'manual' && a.reconocida_en === a.resuelta_en)) {
      nota(persona, a.reconocida_en, 'alerta.reconocer', `«${a.mensaje}» (alerta n.º ${a.id})`, objetivoServidor(srv));
    }
    if (a.resolucion === 'manual' && persona && a.resuelta_en) {
      nota(persona, a.resuelta_en, 'alerta.resolver', `«${a.mensaje}» (alerta n.º ${a.id})`, objetivoServidor(srv));
    }
  }

  // Exportación de la auditoría de hace tres días (cuenta lo que había hasta entonces)
  const exportacion = en(3, 17.2);
  const previos = auditoria.filter((r) => r.momento < exportacion).length;
  nota('laura', exportacion, 'auditoria.exportar', `Exportó ${previos} registros a CSV`);

  // Ids por orden cronológico, como en la base de datos
  acciones.sort((a, b2) => a.creada - b2.creada);
  auditoria.sort((a, b2) => a.momento - b2.momento);

  return {
    ancla,
    usuarios: usuariosIniciales(),
    servidores,
    servicios,
    vigilados,
    comprobaciones,
    alertas: alertasConId,
    acciones: acciones.map((a, i) => ({ ...a, id: i + 1 })),
    auditoria: auditoria.map((r, i) => ({ ...r, id: i + 1 })),
  };
}
