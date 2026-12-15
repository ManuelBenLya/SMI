/**
 * Vuelca el escenario de la demo (src/demo) a JSON: una lectura por minuto de cada servidor
 * durante 31 días, sus alertas y sus servicios. Con ese fichero, backend/scripts/informes_demo.py
 * genera con el backend real los informes PDF de ejemplo que descarga la demo.
 *
 * Uso, desde frontend/:
 *   npx tsc -p scripts && node .demo-volcado/scripts/volcar-demo.js > /tmp/demo.json
 */
import { crearEscenario, USUARIO_DEMO } from '../src/demo/escenario';
import { hayDatos, lectura } from '../src/demo/generador';

const SEG = 1000;
const MIN = 60 * SEG;
const DIAS = 31;

const ancla = Math.floor(Date.now() / MIN) * MIN;
const e = crearEscenario(ancla);
const enAncla = (ms: number | null) => (ms !== null && ms <= ancla ? ms : null);

const servidores = e.servidores.map((srv) => {
  const ultimaInformada = srv.sim.hasta ?? ancla - 20 * SEG;
  const filas: (number[] | null)[] = [];
  let ultima = null;
  // Una lectura por minuto, la última 3 s antes del momento de referencia
  for (let t = ancla - 3 * SEG - DIAS * 24 * 60 * MIN; t <= ancla - 3 * SEG; t += MIN) {
    if (!hayDatos(srv.sim, t)) {
      filas.push(null);
      continue;
    }
    const l = lectura(srv.sim, t);
    ultima = l;
    filas.push([
      l.cpu_usage_pct, l.ram_usage_mb, l.ram_total_mb ?? 0, l.disk_usage_pct, l.disk_os_gb ?? 0, l.disk_db_gb ?? 0,
      l.disk_logs_gb ?? 0, l.disk_free_gb ?? 0, l.network_latency_ms ?? 0,
    ]);
  }
  return {
    id: srv.id,
    nombre: srv.nombre,
    ip_direccion: srv.ip_direccion,
    reglas: {
      aviso_cpu: srv.aviso_cpu, umbral_cpu: srv.umbral_cpu, aviso_ram: srv.aviso_ram, umbral_ram: srv.umbral_ram,
      aviso_disco: srv.aviso_disco, umbral_disco: srv.umbral_disco, aviso_red: srv.aviso_red, umbral_red: srv.umbral_red,
      alerta_duracion_min: srv.alerta_duracion_min, alerta_desconexion: srv.alerta_desconexion,
      anomalias_activas: srv.anomalias_activas, sensibilidad: srv.sensibilidad,
    },
    silenciado_hasta: srv.silenciado_hasta,
    acceso: srv.acceso,
    lecturas: { primera: ancla - 3 * SEG - DIAS * 24 * 60 * MIN, paso: MIN, filas, discos: ultima?.discos_json ?? null },
    servicios_json: (e.servicios.get(srv.id) ?? []).map((s) => ({ ...s })),
    servicios_actualizado: ultimaInformada,
    vigilados: e.vigilados
      .filter((v) => v.servidor_id === srv.id)
      .map((v) => {
        const s = (e.servicios.get(srv.id) ?? []).find((x) => x.origen === v.origen && x.nombre === v.nombre);
        return {
          origen: v.origen, nombre: v.nombre, descripcion: s?.descripcion ?? null, estado: s?.estado ?? null,
          arranque: s?.arranque ?? null, detalle: s?.detalle ?? null, actualizado: ultimaInformada, cambio_estado: v.cambio_estado,
        };
      }),
  };
});

const alertas = e.alertas
  .filter((a) => a.visible <= ancla)
  .map((a) => ({
    servidor_id: a.servidor_id, clave: a.clave, tipo: a.tipo, gravedad: a.gravedad, mensaje: a.mensaje, valor: a.valor,
    limite: a.limite, tiempo: a.tiempo, resuelta_en: enAncla(a.resuelta_en), resolucion: enAncla(a.resuelta_en) ? a.resolucion : null,
    reconocida_por: enAncla(a.reconocida_en) ? a.reconocida_por : null, reconocida_en: enAncla(a.reconocida_en), silenciada: a.silenciada,
  }));

process.stdout.write(JSON.stringify({
  ancla,
  empresa: 'Nébula Logística',
  usuarios: e.usuarios.map(({ id, email, rol }) => ({ id, email, rol })),
  admin: USUARIO_DEMO.admin,
  tecnico: USUARIO_DEMO.tecnico,
  servidores,
  alertas,
}));
