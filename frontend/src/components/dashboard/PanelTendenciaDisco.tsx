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
 * Con un servidor elegido: su uso del disco en el periodo y la previsión con la tendencia de los
 * últimos 7 días. En la vista global, solo la previsión: los discos que llegarían a su crítico
 * antes de un año, del más urgente al que más tarda.
 */
export default function PanelTendenciaDisco({ datos, servidorElegido, servidores, className = '' }: {
  datos: PuntoGrafica[];
  servidorElegido: Servidor | undefined;
  servidores: Servidor[];
  className?: string;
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
  const cargando = !previsiones.datos && (
    <p className="text-xs text-light">{previsiones.error ? 'No se pudo calcular la previsión.' : 'Calculando…'}</p>
  );

  if (servidorElegido) {
    const hayDatos = datos.some((p) => p.disk !== null);
    return (
      <Panel titulo="Disco · %" className={className}>
        {hayDatos
          ? <DiskUsageChart data={datos} critico={criticoDe(servidorElegido)} />
          : <SinDatos alto="h-52">Sin datos en este periodo.</SinDatos>}
        <div className="flex flex-col gap-1.5 border-t border-border pt-3">
          <span className="etiqueta">Previsión</span>
          {cargando || (previsiones.datos?.[0] && <PrevisionServidor prevision={previsiones.datos[0]} />)}
        </div>
      </Panel>
    );
  }

  const crecen = (previsiones.datos ?? [])
    .flatMap((p) => {
      const dias = diasHasta(p.tendencia, criticoDe(p.servidor));
      return dias !== null && dias <= 365 && p.tendencia.tipo === 'crece' ? [{ ...p, dias, porDia: p.tendencia.porDia }] : [];
    })
    .sort((a, b) => a.dias - b.dias);

  return (
    <Panel titulo="Previsión del disco" extra={<span className="font-mono text-xs text-light">tendencia de 7 días</span>} className={className}>
      {cargando || (crecen.length === 0 ? (
        <SinDatos alto="h-40">Al ritmo de los últimos 7 días, ningún disco llegará a su límite crítico en el próximo año.</SinDatos>
      ) : (
        <ul className="flex flex-col">
          {crecen.slice(0, 6).map(({ servidor, dias, porDia }) => (
            <li key={servidor.id} className="flex flex-col gap-0.5 border-t border-border py-2.5 first:border-t-0 first:pt-0">
              <div className="flex items-baseline justify-between gap-3">
                <span className="truncate text-sm text-title">{servidor.nombre}</span>
                <span className={`shrink-0 font-mono text-xs ${tonoDias(dias)}`}>{dias === 0 ? 'ya supera el crítico' : `crítico en ${textoDias(dias)}`}</span>
              </div>
              <div className="flex items-baseline justify-between gap-3 font-mono text-[11px] text-light">
                <span>+{formatoNumero(porDia, 2)} % al día</span>
                <span>crítico {criticoDe(servidor)} %</span>
              </div>
            </li>
          ))}
        </ul>
      ))}
    </Panel>
  );
}
