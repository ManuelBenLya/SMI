"use client";

import DiskUsageChart from '@/components/charts/DiskUsageChart';
import type { PuntoGrafica } from '@/components/charts/tipos';
import Panel, { SinDatos } from '@/components/ui/Panel';
import { useCarga } from '@/hooks/useCarga';
import { formatoNumero } from '@/services/formato';
import { getSerie } from '@/services/metricaService';
import { DIAS_MINIMOS_TENDENCIA, diasHasta, tendenciaDisco, textoDias, tonoDias, type Tendencia } from '@/services/prevision';
import type { Servidor } from '@/services/tipos';

interface Prevision {
  servidor: Servidor;
  tendencia: Tendencia;
}

const criticoDe = (servidor: Servidor) => servidor.umbral_disco ?? 95;
const avisoDe = (servidor: Servidor) => servidor.aviso_disco ?? 85;

function Fila({ etiqueta, children }: { etiqueta: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3 text-xs">
      <span className="min-w-0 truncate text-light">{etiqueta}</span>
      <span className="shrink-0 font-mono">{children}</span>
    </div>
  );
}

/** Previsión de un servidor: cuánto crece y cuándo llega al aviso, al crítico y al 100 %. */
function PrevisionServidor({ prevision: { servidor, tendencia } }: { prevision: Prevision }) {
  if (tendencia.tipo === 'pocos-datos') {
    return <p className="text-xs text-light">La previsión necesita {DIAS_MINIMOS_TENDENCIA} días de lecturas.</p>;
  }
  if (tendencia.tipo === 'estable') {
    return <Fila etiqueta="Últimos 7 días">estable, no crece</Fila>;
  }
  const aviso = avisoDe(servidor);
  const critico = criticoDe(servidor);
  const hastaAviso = diasHasta(tendencia, aviso);
  const hastaCritico = diasHasta(tendencia, critico);
  const hastaLleno = diasHasta(tendencia, 100);
  return (
    <div className="flex flex-col gap-1">
      <Fila etiqueta="Crece (últimos 7 días)">+{formatoNumero(tendencia.porDia, 2)} % al día</Fila>
      {tendencia.actual < aviso && hastaAviso !== null && (
        <Fila etiqueta={`Aviso (${aviso} %)`}><span className={tonoDias(hastaAviso)}>en {textoDias(hastaAviso)}</span></Fila>
      )}
      {hastaCritico !== null && (
        <Fila etiqueta={`Crítico (${critico} %)`}>
          <span className={tonoDias(hastaCritico)}>{hastaCritico === 0 ? 'ya lo supera' : `en ${textoDias(hastaCritico)}`}</span>
        </Fila>
      )}
      {hastaLleno !== null && <Fila etiqueta="Lleno">{`en ${textoDias(hastaLleno)}`}</Fila>}
    </div>
  );
}

/**
 * Uso del disco principal en el periodo elegido y su previsión con la tendencia de los últimos
 * 7 días. Sin servidor elegido, la previsión muestra los discos que antes llegarían al crítico.
 */
export default function PanelTendenciaDisco({ datos, servidorElegido, servidores }: {
  datos: PuntoGrafica[];
  servidorElegido: Servidor | undefined;
  servidores: Servidor[];
}) {
  const objetivo = servidorElegido ? [servidorElegido] : servidores;
  // La tendencia cambia despacio: basta con recalcularla cada 10 minutos
  const previsiones = useCarga(
    () => Promise.all(objetivo.map(async (servidor): Promise<Prevision> => ({
      servidor,
      tendencia: tendenciaDisco((await getSerie('7d', servidor.id)).puntos),
    }))),
    `tendencia-disco|${objetivo.map((s) => s.id).join(',')}`,
    600000,
  );
  const hayDatos = datos.some((p) => p.disk !== null);

  // Vista global: los que llegarán a su crítico antes de un año, del más urgente al que más tarda
  const crecen = (previsiones.datos ?? [])
    .map((p) => ({ ...p, dias: diasHasta(p.tendencia, criticoDe(p.servidor)) }))
    .filter((p): p is Prevision & { dias: number } => p.dias !== null && p.dias <= 365)
    .sort((a, b) => a.dias - b.dias);

  return (
    <Panel titulo="Disco · %">
      {hayDatos
        ? <DiskUsageChart data={datos} critico={servidorElegido ? criticoDe(servidorElegido) : undefined} />
        : <SinDatos alto="h-52">Sin datos en este periodo.</SinDatos>}
      <div className="flex flex-col gap-1.5 border-t border-border pt-3">
        <span className="etiqueta">Previsión</span>
        {!previsiones.datos ? (
          <p className="text-xs text-light">{previsiones.error ? 'No se pudo calcular la previsión.' : 'Calculando…'}</p>
        ) : servidorElegido ? (
          previsiones.datos[0] && <PrevisionServidor prevision={previsiones.datos[0]} />
        ) : crecen.length === 0 ? (
          <p className="text-xs text-light">Al ritmo de los últimos 7 días, ningún disco llegará a su crítico en el próximo año.</p>
        ) : (
          crecen.slice(0, 3).map(({ servidor, dias }) => (
            <Fila key={servidor.id} etiqueta={<>{servidor.nombre} <span className="text-light/70">· crítico {criticoDe(servidor)} %</span></>}>
              <span className={tonoDias(dias)}>{dias === 0 ? 'ya lo supera' : `en ${textoDias(dias)}`}</span>
            </Fila>
          ))
        )}
      </div>
    </Panel>
  );
}
