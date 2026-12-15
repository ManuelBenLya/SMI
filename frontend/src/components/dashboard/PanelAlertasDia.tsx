"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

import { COLOR, ejeTick, estiloEtiquetaTooltip, estiloTooltip } from '@/components/charts/tipos';
import Panel, { SinDatos } from '@/components/ui/Panel';
import { useCarga } from '@/hooks/useCarga';
import { getAlertas } from '@/services/alertaService';
import type { Alerta } from '@/services/tipos';

const DIAS = 14;

interface Dia {
  etiqueta: string;
  fecha: string;
  criticas: number;
  avisos: number;
}

// Día local (AAAA-MM-DD) de una fecha, para agrupar
const claveDia = (fecha: Date) => fecha.toLocaleDateString('sv-SE');

/** Alertas que empezaron cada uno de los últimos 14 días, separadas por gravedad. */
function porDia(alertas: Alerta[], ahora: Date): Dia[] {
  const dias: Dia[] = [];
  const indice = new Map<string, Dia>();
  for (let i = DIAS - 1; i >= 0; i--) {
    const fecha = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate() - i);
    const dia = {
      etiqueta: i === 0 ? 'hoy' : fecha.toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric' }),
      fecha: fecha.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' }),
      criticas: 0,
      avisos: 0,
    };
    dias.push(dia);
    indice.set(claveDia(fecha), dia);
  }
  for (const alerta of alertas) {
    const dia = indice.get(claveDia(new Date(alerta.tiempo)));
    if (!dia) continue;
    if (alerta.gravedad === 'critico') dia.criticas++;
    else dia.avisos++;
  }
  return dias;
}

const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

function Leyenda({ color, texto }: { color: string; texto: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span aria-hidden className="inline-block h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: color }} />
      {texto}
    </span>
  );
}

/** Barras de las alertas de los últimos 14 días: de un vistazo, si la cosa va a mejor o a peor. */
export default function PanelAlertasDia({ vista, className = '' }: { vista: string; className?: string }) {
  // El historial completo de alertas visibles (el filtro por servidor se hace aquí)
  const alertas = useCarga(() => getAlertas('todas', 1000), 'alertas-historial', 60000);
  const delServidor = (alertas.datos ?? []).filter((a) => vista === 'all' || a.servidor_id === vista);
  const dias = porDia(delServidor, new Date());
  const criticas = dias.reduce((s, d) => s + d.criticas, 0);
  const total = criticas + dias.reduce((s, d) => s + d.avisos, 0);

  const resumen = alertas.datos && total > 0 && (
    <span className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-xs text-light">
      <span>{plural(total, 'alerta', 'alertas')}</span>
      <Leyenda color={COLOR.rellenoPeligro} texto={plural(criticas, 'crítica', 'críticas')} />
      <Leyenda color={COLOR.rellenoAviso} texto={plural(total - criticas, 'aviso', 'avisos')} />
    </span>
  );

  return (
    <Panel titulo="Alertas · últimos 14 días" extra={resumen} className={className}>
      {!alertas.datos ? (
        <SinDatos alto="h-52">{alertas.error ? 'No se pudo cargar el historial de alertas.' : 'Cargando…'}</SinDatos>
      ) : total === 0 ? (
        <SinDatos alto="h-52">Ninguna alerta en los últimos 14 días.</SinDatos>
      ) : (
        <div className="h-52 w-full" role="img" aria-label={`${plural(total, 'alerta', 'alertas')} en los últimos 14 días, ${plural(criticas, 'crítica', 'críticas')}`}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={dias} margin={{ top: 8, right: 8, left: -26, bottom: 0 }} barCategoryGap="22%">
              <CartesianGrid vertical={false} stroke={COLOR.borde} />
              <XAxis dataKey="etiqueta" tick={ejeTick} tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={8} />
              <YAxis allowDecimals={false} tick={ejeTick} tickLine={false} axisLine={false} />
              <Tooltip
                contentStyle={estiloTooltip}
                labelStyle={estiloEtiquetaTooltip}
                cursor={{ fill: 'rgb(var(--c-light) / 0.08)' }}
                labelFormatter={(_, carga) => carga?.[0]?.payload?.fecha ?? ''}
                formatter={(valor, nombre) => [valor, nombre]}
              />
              {/* Las críticas abajo; la separación entre tramos es el color del fondo */}
              <Bar dataKey="criticas" name="Críticas" stackId="gravedad" fill={COLOR.rellenoPeligro} stroke={COLOR.superficie} strokeWidth={1} isAnimationActive={false} />
              <Bar dataKey="avisos" name="Avisos" stackId="gravedad" fill={COLOR.rellenoAviso} stroke={COLOR.superficie} strokeWidth={1} radius={[3, 3, 0, 0]} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </Panel>
  );
}
