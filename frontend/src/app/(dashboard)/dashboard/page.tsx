"use client";

import { useState } from 'react';

import CpuChart from '@/components/charts/CpuChart';
import NetworkChart from '@/components/charts/NetworkChart';
import RamChart from '@/components/charts/RamChart';
import { banda, type PuntoGrafica } from '@/components/charts/tipos';
import ListaNodos from '@/components/dashboard/ListaNodos';
import MapaNormal from '@/components/dashboard/MapaNormal';
import PanelAlertasDia from '@/components/dashboard/PanelAlertasDia';
import PanelDisco from '@/components/dashboard/PanelDisco';
import PanelFlota from '@/components/dashboard/PanelFlota';
import PanelServicios from '@/components/dashboard/PanelServicios';
import PanelTendenciaDisco from '@/components/dashboard/PanelTendenciaDisco';
import SelectorRango from '@/components/dashboard/SelectorRango';
import SelectorVista from '@/components/dashboard/SelectorVista';
import Panel, { CabeceraPagina, SinDatos } from '@/components/ui/Panel';
import { ESTADOS_PROBLEMA } from '@/components/ui/Estado';
import { useAhora } from '@/hooks/useAhora';
import { useCarga } from '@/hooks/useCarga';
import { getAlertasActivas } from '@/services/alertaService';
import { extraerMensajeError } from '@/services/api';
import { describirIntervalo, formatoEjeTiempo, formatoNumero } from '@/services/formato';
import { getSerie, getUltimas } from '@/services/metricaService';
import { getVigilados } from '@/services/servicioService';
import { getServidores } from '@/services/servidorService';
import { useUsuarioActual } from '@/services/sesion';
import type { Metrica, Rango, Servidor } from '@/services/tipos';

/** La lectura más alta de una métrica y de qué servidor es (en la vista global, el más cargado). */
function mayor(lecturas: Metrica[], valor: (m: Metrica) => number | null) {
  let resultado: { servidorId: string; valor: number } | null = null;
  for (const m of lecturas) {
    const v = valor(m);
    if (v !== null && (!resultado || v > resultado.valor)) resultado = { servidorId: m.servidor_id, valor: v };
  }
  return resultado;
}

/** Color de una cifra según los límites de su servidor. */
const tonoLimites = (valor: number, aviso: number, critico: number) =>
  valor >= critico ? 'text-danger' : valor >= aviso ? 'text-warn' : 'text-title';

function Kpi({ etiqueta, valor, unidad, sub, tono = 'text-title' }: {
  etiqueta: string;
  valor: string;
  unidad?: string;
  sub: React.ReactNode;
  tono?: string;
}) {
  return (
    <div className="panel flex min-w-0 flex-col gap-2.5 p-4">
      <span className="etiqueta">{etiqueta}</span>
      <span className={`truncate font-mono text-[30px] font-medium leading-none tracking-tight ${tono}`}>
        {valor}
        {unidad && <span className="ml-1 text-base text-light">{unidad}</span>}
      </span>
      <span className="truncate text-xs text-light">{sub}</span>
    </div>
  );
}

const SIN_LECTURAS = 'Sin datos en este periodo. Comprueba que el agente está en marcha.';

export default function DashboardPage() {
  const usuario = useUsuarioActual();
  const [rango, setRango] = useState<Rango>('1h');
  const [vistaElegida, setVistaElegida] = useState('all');
  const ahora = useAhora();

  const servidores = useCarga(getServidores, 'servidores', 10000);
  const listaServidores = servidores.datos ?? [];

  // Si el servidor elegido deja de existir (lo han borrado), se vuelve a la vista global
  const vista = vistaElegida === 'all' || !servidores.datos || listaServidores.some((s) => s.id === vistaElegida)
    ? vistaElegida
    : 'all';
  const servidorElegido = listaServidores.find((s) => s.id === vista);

  // Las gráficas en el tiempo son de un servidor: la vista global no las pide (una media de
  // servidores distintos escondería al que está en apuros)
  const serie = useCarga(
    () => (vista === 'all' ? Promise.resolve(null) : getSerie(rango, vista)),
    `serie|${rango}|${vista}`,
    rango === '15m' || rango === '1h' ? 10000 : 60000,
  );
  const ultimas = useCarga(() => getUltimas(vista), `ultimas|${vista}`, 10000);
  const alertas = useCarga(getAlertasActivas, 'alertas', 15000);
  const vigilados = useCarga(() => getVigilados(vista), `vigilados|${vista}`, 20000);

  const datosGraficas: PuntoGrafica[] = (serie.datos?.puntos ?? []).map((p) => ({
    time: formatoEjeTiempo(p.tiempo, rango),
    cpu: p.cpu_usage_pct,
    ram: p.ram_usage_pct,
    network: p.network_latency_ms,
    disk: p.disk_usage_pct,
    bandaCpu: banda(p.banda_cpu_min, p.banda_cpu_max),
    bandaRam: banda(p.banda_ram_min, p.banda_ram_max),
    bandaRed: banda(p.banda_red_min, p.banda_red_max),
  }));
  const hayBanda = datosGraficas.some((p) => p.bandaCpu || p.bandaRam || p.bandaRed);
  const hayDatos = datosGraficas.length > 0;
  const hayRam = datosGraficas.some((p) => p.ram !== null);

  // Valores actuales: última lectura de los servidores que siguen Online
  const online = new Set(listaServidores.filter((s) => s.estado === 'Online').map((s) => s.id));
  const lecturasActuales = (ultimas.datos ?? []).filter((m) => online.has(m.servidor_id));
  // Con un servidor, su lectura; en la vista global, la más alta y de quién es
  const cpuActual = mayor(lecturasActuales, (m) => m.cpu_usage_pct);
  const ramActual = mayor(lecturasActuales, (m) => m.ram_usage_pct);
  const servidorDe = (id: string | undefined): Servidor | undefined => listaServidores.find((s) => s.id === id);
  const kpiMetrica = (lectura: ReturnType<typeof mayor>, aviso: (s: Servidor) => number, critico: (s: Servidor) => number) => {
    const servidor = servidorDe(lectura?.servidorId);
    if (!lectura || !servidor) return { valor: '—', unidad: undefined, tono: 'text-title', sub: servidorElegido ? 'sin lecturas' : 'ningún servidor online' };
    return {
      valor: formatoNumero(lectura.valor),
      unidad: '%',
      tono: tonoLimites(lectura.valor, aviso(servidor), critico(servidor)),
      sub: servidorElegido
        ? `aviso ${aviso(servidor)} % · crítico ${critico(servidor)} %`
        : <><span className="text-text">{servidor.nombre}</span> · el más alto de {online.size} online</>,
    };
  };
  const kpiCpu = kpiMetrica(cpuActual, (s) => s.aviso_cpu ?? 80, (s) => s.umbral_cpu ?? 95);
  const kpiRam = kpiMetrica(ramActual, (s) => s.aviso_ram ?? 85, (s) => s.umbral_ram ?? 95);

  const alertasVista = (alertas.datos ?? []).filter((a) => vista === 'all' || a.servidor_id === vista);
  const criticasVista = alertasVista.filter((a) => a.gravedad === 'critico').length;
  const serviciosConProblemas = (vigilados.datos ?? []).filter((s) => s.estado && ESTADOS_PROBLEMA.includes(s.estado)).length;
  const errorCarga = servidores.error || serie.error;
  const intervalo = serie.datos && hayDatos && (
    <span className="flex items-center gap-3 font-mono text-xs text-light">
      {hayBanda && (
        <span className="flex items-center gap-1.5" title="Umbrales dinámicos: por encima de la banda, el valor es inusual para la hora">
          <span aria-hidden className="inline-block h-2.5 w-4 rounded-sm border border-dashed border-ok/50 bg-ok/10" />
          lo normal a esta hora
        </span>
      )}
      <span>media cada {describirIntervalo(serie.datos.intervalo_segundos)}</span>
    </span>
  );

  return (
    <div className="mx-auto flex max-w-[1500px] flex-col gap-5">
      <CabeceraPagina ruta={`Infraestructura / ${servidorElegido?.nombre ?? 'Resumen'}`} titulo="Resumen del sistema">
        {/* El periodo solo afecta a las gráficas de un servidor */}
        {servidorElegido && <SelectorRango valor={rango} onChange={setRango} />}
        <SelectorVista servidores={listaServidores} valor={vista} onChange={setVistaElegida} />
      </CabeceraPagina>

      {errorCarga ? (
        <div className="aviso-error">{extraerMensajeError(errorCarga, 'No se pudieron cargar los datos del panel.')}</div>
      ) : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {servidorElegido ? (
          <Kpi
            etiqueta="Estado"
            valor={servidorElegido.estado === 'Online' ? 'ONLINE' : 'OFFLINE'}
            tono={servidorElegido.estado === 'Online' ? 'text-ok' : 'text-light'}
            sub={<span className="font-mono">{servidorElegido.ip_direccion}</span>}
          />
        ) : (
          <Kpi
            etiqueta="Servidores online"
            valor={`${online.size}/${listaServidores.length}`}
            tono={listaServidores.length > 0 && online.size < listaServidores.length ? 'text-warn' : 'text-title'}
            sub={listaServidores.length === online.size ? 'todos responden' : `${listaServidores.length - online.size} sin conexión`}
          />
        )}
        <Kpi
          etiqueta="Alertas activas"
          valor={String(alertasVista.length)}
          tono={criticasVista > 0 ? 'text-danger' : alertasVista.length > 0 ? 'text-warn' : 'text-title'}
          sub={alertasVista.length === 0
            ? 'nada pendiente'
            : (
              <span>
                {criticasVista > 0 && <span className="text-danger">{criticasVista} {criticasVista === 1 ? 'crítica' : 'críticas'}</span>}
                {criticasVista > 0 && alertasVista.length > criticasVista && ' · '}
                {alertasVista.length > criticasVista && (
                  <span className="text-warn">{alertasVista.length - criticasVista} {alertasVista.length - criticasVista === 1 ? 'aviso' : 'avisos'}</span>
                )}
                {serviciosConProblemas > 0 && ` · ${serviciosConProblemas} ${serviciosConProblemas === 1 ? 'servicio con problemas' : 'servicios con problemas'}`}
              </span>
            )}
        />
        <Kpi etiqueta={servidorElegido ? 'CPU' : 'CPU más alta'} {...kpiCpu} />
        <Kpi etiqueta={servidorElegido ? 'RAM' : 'RAM más alta'} {...kpiRam} />
      </div>

      {servidorElegido ? (
        <>
          {/* Un servidor: qué le pasa, con sus gráficas en el tiempo */}
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
            <Panel titulo="CPU · %" extra={intervalo} className="xl:col-span-2">
              {hayDatos ? <CpuChart data={datosGraficas} critico={servidorElegido.umbral_cpu} /> : <SinDatos alto="h-64">{SIN_LECTURAS}</SinDatos>}
            </Panel>
            <ListaNodos servidores={listaServidores} vista={vista} onElegir={setVistaElegida} />
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <Panel titulo="RAM · %">
              {hayRam ? <RamChart data={datosGraficas} critico={servidorElegido.umbral_ram} /> : <SinDatos alto="h-52">{SIN_LECTURAS}</SinDatos>}
            </Panel>
            <Panel titulo="Latencia · ms">
              {hayDatos ? <NetworkChart data={datosGraficas} critico={servidorElegido.umbral_red} /> : <SinDatos alto="h-52">{SIN_LECTURAS}</SinDatos>}
            </Panel>
            <PanelTendenciaDisco datos={datosGraficas} servidorElegido={servidorElegido} servidores={listaServidores} />
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <PanelAlertasDia vista={vista} className="lg:col-span-2" />
            <PanelDisco metricas={ultimas.datos ?? []} servidores={listaServidores} conNombre={false} />
          </div>

          <MapaNormal key={servidorElegido.id} servidor={servidorElegido} />
        </>
      ) : (
        <>
          {/* Toda la infraestructura: cuál necesita atención */}
          <PanelFlota servidores={listaServidores} ultimas={ultimas.datos ?? []} alertas={alertas.datos ?? []} onElegir={setVistaElegida} ahora={ahora} />

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <PanelAlertasDia vista={vista} className="lg:col-span-2" />
            <PanelTendenciaDisco datos={[]} servidorElegido={undefined} servidores={listaServidores} />
          </div>
        </>
      )}

      {/* Al final: con muchos servicios la tabla es larga y no debe separar las gráficas */}
      <PanelServicios servicios={vigilados.datos} conServidor={!servidorElegido} esAdmin={usuario?.rol === 'admin'} ahora={ahora} />
    </div>
  );
}
