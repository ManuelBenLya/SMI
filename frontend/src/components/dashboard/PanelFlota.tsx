"use client";

import { ChevronRight } from 'lucide-react';

import { EstadoServidor } from '@/components/ui/Estado';
import Panel, { SinDatos } from '@/components/ui/Panel';
import { formatoNumero, haceTiempo } from '@/services/formato';
import type { Alerta, Metrica, Servidor } from '@/services/tipos';

type Tono = 'ok' | 'aviso' | 'critico';

// Mismos colores de estado que las alertas: verde por debajo del aviso, ámbar desde el aviso y rojo desde el crítico
const FONDO: Record<Tono, string> = {
  ok: 'bg-[rgb(var(--c-calor-ok))]',
  aviso: 'bg-[rgb(var(--c-calor-warn))]',
  critico: 'bg-[rgb(var(--c-calor-danger))]',
};

const tono = (valor: number, aviso: number, critico: number): Tono =>
  valor >= critico ? 'critico' : valor >= aviso ? 'aviso' : 'ok';

const limites = (s: Servidor) => ({
  cpu: [s.aviso_cpu ?? 80, s.umbral_cpu ?? 95],
  ram: [s.aviso_ram ?? 85, s.umbral_ram ?? 95],
  disco: [s.aviso_disco ?? 85, s.umbral_disco ?? 95],
  red: [s.aviso_red ?? 300, s.umbral_red ?? 1000],
});

interface Fila {
  servidor: Servidor;
  lectura: Metrica | undefined;
  criticas: number;
  avisos: number;
  /** Para ordenar: primero los que necesitan atención. */
  prioridad: number;
  carga: number;
}

/** Barra de uso con su valor; el ancho es el % (o, en la latencia, la fracción del límite crítico). */
function Barra({ etiqueta, valor, ancho, texto, estado, className = '' }: {
  etiqueta: string;
  valor: number | null | undefined;
  ancho: number;
  texto: string;
  estado: Tono;
  className?: string;
}) {
  return (
    <div className={`flex min-w-0 flex-col gap-1 ${className}`}>
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-[11px] text-light md:hidden">{etiqueta}</span>
        <span className="ml-auto font-mono text-xs text-text">{valor === null || valor === undefined ? '—' : texto}</span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-raised" aria-hidden>
        {valor !== null && valor !== undefined && (
          <div className={`h-full rounded-full ${FONDO[estado]}`} style={{ width: `${Math.max(2, Math.min(100, ancho))}%` }} />
        )}
      </div>
    </div>
  );
}

/**
 * Vista global: una fila por servidor con su CPU, RAM, disco y latencia actuales, coloreados
 * según los límites de cada uno, y sus alertas activas. Van primero los que necesitan atención
 * (sin conexión, con alertas críticas, con avisos) y, a igualdad, del más cargado al menos. Al
 * pulsar uno se muestra solo ese servidor.
 */
export default function PanelFlota({ servidores, ultimas, alertas, onElegir, ahora }: {
  servidores: Servidor[];
  ultimas: Metrica[];
  alertas: Alerta[];
  onElegir: (id: string) => void;
  ahora: number;
}) {
  const lecturas = new Map(ultimas.map((m) => [m.servidor_id, m]));
  const filas: Fila[] = servidores.map((servidor) => {
    const lectura = lecturas.get(servidor.id);
    const suyas = alertas.filter((a) => a.servidor_id === servidor.id);
    const criticas = suyas.filter((a) => a.gravedad === 'critico').length;
    const avisos = suyas.length - criticas;
    const l = limites(servidor);
    // Carga: la métrica más cerca de su límite de aviso (1 = en el aviso)
    const carga = lectura
      ? Math.max(
        lectura.cpu_usage_pct / l.cpu[0],
        (lectura.ram_usage_pct ?? 0) / l.ram[0],
        lectura.disk_usage_pct / l.disco[0],
        (lectura.network_latency_ms ?? 0) / l.red[0],
      )
      : 0;
    const online = servidor.estado === 'Online';
    const prioridad = !online ? 3 : criticas > 0 ? 2 : avisos > 0 ? 1 : 0;
    return { servidor, lectura: online ? lectura : undefined, criticas, avisos, prioridad, carga };
  });
  filas.sort((a, b) => b.prioridad - a.prioridad || b.carga - a.carga || a.servidor.nombre.localeCompare(b.servidor.nombre));
  const online = servidores.filter((s) => s.estado === 'Online').length;

  const extra = (
    <span className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-xs text-light">
      <span>{online}/{servidores.length} online</span>
      <span className="hidden items-center gap-1.5 sm:flex"><span aria-hidden className={`h-2 w-2 rounded-full ${FONDO.ok}`} />bajo el aviso</span>
      <span className="hidden items-center gap-1.5 sm:flex"><span aria-hidden className={`h-2 w-2 rounded-full ${FONDO.aviso}`} />aviso</span>
      <span className="hidden items-center gap-1.5 sm:flex"><span aria-hidden className={`h-2 w-2 rounded-full ${FONDO.critico}`} />crítico</span>
    </span>
  );

  // Columnas en escritorio; en el móvil, nombre y alertas arriba y CPU, RAM y disco debajo
  const rejilla = 'grid grid-cols-3 gap-x-3 gap-y-2 md:grid-cols-[minmax(150px,1.4fr)_repeat(4,minmax(0,1fr))_110px_16px] md:items-center md:gap-x-5';

  return (
    <Panel titulo="Servidores" extra={extra}>
      {servidores.length === 0 ? (
        <SinDatos alto="h-40">Aún no hay servidores. Añade uno en Servidores e instala el agente en él.</SinDatos>
      ) : (
        <div className="-mx-2 flex flex-col">
          <div className={`${rejilla} hidden px-2 pb-2 font-mono text-[11px] uppercase tracking-[0.08em] text-light md:grid`}>
            <span>Servidor</span><span>CPU</span><span>RAM</span><span>Disco</span><span>Latencia</span><span>Alertas</span><span />
          </div>
          {filas.map(({ servidor, lectura, criticas, avisos }) => {
            const l = limites(servidor);
            return (
              <button
                key={servidor.id}
                onClick={() => onElegir(servidor.id)}
                title={`Ver solo ${servidor.nombre}`}
                className={`${rejilla} rounded border-t border-border px-2 py-3 text-left transition-colors first-of-type:border-t-0 hover:bg-raised/50 md:first-of-type:border-t`}
              >
                <span className="order-1 col-span-2 flex min-w-0 items-center gap-3 md:order-1 md:col-span-1">
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate text-sm text-title">{servidor.nombre}</span>
                    <span className="truncate font-mono text-[11px] text-light">{servidor.ip_direccion}</span>
                  </span>
                  <EstadoServidor estado={servidor.estado} />
                </span>

                <span className="order-2 flex items-center justify-end gap-2 font-mono text-xs md:order-6 md:justify-start">
                  {criticas > 0 && <span className="text-danger">{criticas} {criticas === 1 ? 'crítica' : 'críticas'}</span>}
                  {avisos > 0 && <span className="text-warn">{avisos} {avisos === 1 ? 'aviso' : 'avisos'}</span>}
                  {criticas + avisos === 0 && <span className="text-light">—</span>}
                </span>

                {lectura ? (
                  <>
                    <Barra className="order-3 md:order-2" etiqueta="CPU" valor={lectura.cpu_usage_pct} ancho={lectura.cpu_usage_pct}
                      texto={`${formatoNumero(lectura.cpu_usage_pct)} %`} estado={tono(lectura.cpu_usage_pct, l.cpu[0], l.cpu[1])} />
                    <Barra className="order-4 md:order-3" etiqueta="RAM" valor={lectura.ram_usage_pct} ancho={lectura.ram_usage_pct ?? 0}
                      texto={`${formatoNumero(lectura.ram_usage_pct ?? 0)} %`} estado={tono(lectura.ram_usage_pct ?? 0, l.ram[0], l.ram[1])} />
                    <Barra className="order-5 md:order-4" etiqueta="Disco" valor={lectura.disk_usage_pct} ancho={lectura.disk_usage_pct}
                      texto={`${formatoNumero(lectura.disk_usage_pct)} %`} estado={tono(lectura.disk_usage_pct, l.disco[0], l.disco[1])} />
                    <Barra className="order-6 hidden md:order-5 md:flex" etiqueta="Latencia" valor={lectura.network_latency_ms}
                      ancho={((lectura.network_latency_ms ?? 0) / l.red[1]) * 100}
                      texto={`${formatoNumero(lectura.network_latency_ms ?? 0, 0)} ms`} estado={tono(lectura.network_latency_ms ?? 0, l.red[0], l.red[1])} />
                  </>
                ) : (
                  <span className="order-3 col-span-3 text-xs text-light md:order-2 md:col-span-4">
                    Sin conexión{lecturas.get(servidor.id) ? ` · última lectura ${haceTiempo(lecturas.get(servidor.id)!.tiempo, ahora)}` : ''}
                  </span>
                )}

                <ChevronRight size={16} aria-hidden className="order-7 hidden text-light md:block" />
              </button>
            );
          })}
        </div>
      )}
    </Panel>
  );
}
