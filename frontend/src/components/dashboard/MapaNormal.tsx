"use client";

import { useState } from 'react';

import { estadoFranja, METRICAS_DINAMICAS } from '@/components/ui/ModalReglasAlerta';
import Panel, { SinDatos } from '@/components/ui/Panel';
import { useCarga } from '@/hooks/useCarga';
import { formatoNumero } from '@/services/formato';
import { getLineaBase } from '@/services/servidorService';
import type { FranjaLineaBase, MetricaDinamica, Servidor } from '@/services/tipos';

const HORAS = Array.from({ length: 24 }, (_, h) => h);
const TIPOS_DIA = [
  { desplazamiento: 0, etiqueta: 'Laborables', corta: 'L-V' },
  { desplazamiento: 24, etiqueta: 'Fin de semana', corta: 'S-D' },
];

// Ancho de la columna de etiquetas (corta en el móvil); las horas se alinean con ella
const COLUMNA = 'w-9 sm:w-[104px]';
const SANGRIA = 'pl-[38px] sm:pl-[106px]';

/*
 * Colores de semáforo según lo cerca que está lo normal de su límite de aviso (variables
 * --c-calor-* de globals.css, una versión de cada tema): verde lejos del límite (más tenue
 * cuanto más bajo), ámbar al acercarse y rojo al llegar.
 */
const VERDE_HASTA = 0.6;
const AMBAR_EN = 0.85;
const mezcla = (a: string, b: string, t: number) =>
  `color-mix(in oklab, rgb(var(--c-calor-${b})) ${Math.round(t * 100)}%, rgb(var(--c-calor-${a})))`;

function colorCelda(valor: number, aviso: number): string {
  const t = Math.min(1, Math.max(0, valor / aviso));
  if (t < VERDE_HASTA) return `rgb(var(--c-calor-ok) / ${(0.2 + 0.8 * (t / VERDE_HASTA)).toFixed(2)})`;
  if (t < AMBAR_EN) return mezcla('ok', 'warn', (t - VERDE_HASTA) / (AMBAR_EN - VERDE_HASTA));
  return mezcla('warn', 'danger', (t - AMBAR_EN) / (1 - AMBAR_EN));
}

// La misma escala, para la leyenda de cada métrica
const DEGRADADO = `linear-gradient(to right, rgb(var(--c-calor-ok) / 0.2), rgb(var(--c-calor-ok)) ${VERDE_HASTA * 100}%, rgb(var(--c-calor-warn)) ${AMBAR_EN * 100}%, rgb(var(--c-calor-danger)))`;

/** Límite de aviso del servidor para cada métrica (los valores por defecto si no tiene). */
const avisoDe = (servidor: Servidor, metrica: MetricaDinamica) =>
  metrica === 'cpu' ? servidor.aviso_cpu ?? 80 : metrica === 'ram' ? servidor.aviso_ram ?? 85 : servidor.aviso_red ?? 300;

function Celda({ franja, aviso, actual, elegida, onElegir }: {
  franja: FranjaLineaBase | undefined;
  aviso: number;
  actual: boolean;
  elegida: boolean;
  onElegir: () => void;
}) {
  const aprendida = franja && (franja.estado === 'lista' || franja.estado === 'cubierta');
  return (
    <button
      type="button"
      onMouseEnter={onElegir}
      onFocus={onElegir}
      onClick={onElegir}
      aria-label={franja ? `${franja.descripcion}: mediana ${formatoNumero(franja.q50)}` : 'sin datos'}
      className={`h-6 min-w-0 flex-1 rounded-[3px] outline-offset-1 ${aprendida ? '' : 'bg-raised'} ${
        actual ? 'outline outline-2 outline-title' : elegida ? 'outline outline-1 outline-light' : ''
      }`}
      style={aprendida ? { backgroundColor: colorCelda(franja.q50, aviso) } : undefined}
    />
  );
}

/**
 * Lo normal de cada hora según los umbrales dinámicos del servidor: la mediana de CPU, RAM y
 * latencia de laborables y fines de semana en las últimas 4 semanas. Al pasar por una celda
 * (o tocarla) se ve el detalle; la franja de ahora va recuadrada.
 */
export default function MapaNormal({ servidor }: { servidor: Servidor }) {
  const linea = useCarga(() => getLineaBase(servidor.id), `linea-base|${servidor.id}`, 600000);
  const [eleccion, setEleccion] = useState<{ metrica: MetricaDinamica; franja: number } | null>(null);
  const datos = linea.datos;

  const titulo = 'Lo normal de cada hora';
  const extra = <span className="font-mono text-xs text-light">verde: lejos del aviso · ámbar: cerca · rojo: en el límite</span>;

  if (!datos) {
    return (
      <Panel titulo={titulo}>
        <SinDatos alto="h-40">{linea.error ? 'No se pudo cargar la línea base.' : 'Cargando…'}</SinDatos>
      </Panel>
    );
  }
  if (!datos.anomalias_activas) {
    return (
      <Panel titulo={titulo}>
        <SinDatos alto="h-28">Los umbrales dinámicos están desactivados en este servidor. Actívalos en sus reglas de alerta para que aprenda lo normal de cada hora.</SinDatos>
      </Panel>
    );
  }
  // Un backend anterior a la 1.4.0 no envía las franjas: se trata como si aún no hubiera datos
  const todas = datos.franjas ?? [];
  const metricas = METRICAS_DINAMICAS.filter((m) => todas.some((f) => f.metrica === m.clave));
  if (metricas.length === 0) {
    return (
      <Panel titulo={titulo}>
        <SinDatos alto="h-28">Aún no hay datos suficientes: cada hora necesita {datos.dias_minimos} días de lecturas.</SinDatos>
      </Panel>
    );
  }

  const buscar = (metrica: MetricaDinamica, numero: number) => todas.find((f) => f.metrica === metrica && f.franja === numero);
  const elegida = eleccion ?? { metrica: metricas[0].clave, franja: datos.franja_actual };
  const infoElegida = METRICAS_DINAMICAS.find((m) => m.clave === elegida.metrica)!;
  const franjaElegida = buscar(elegida.metrica, elegida.franja);
  const estado = estadoFranja(franjaElegida, infoElegida.unidad, datos);

  return (
    <Panel titulo={titulo} extra={extra}>
      <div className="flex flex-col gap-3" onMouseLeave={() => setEleccion(null)}>
        {/* Horas: una de cada tres para que quepan también en el móvil */}
        <div className={`flex items-end gap-[2px] ${SANGRIA}`}>
          {HORAS.map((h) => (
            <span key={h} className="min-w-0 flex-1 font-mono text-[10px] text-light">{h % 3 === 0 ? String(h).padStart(2, '0') : ''}</span>
          ))}
        </div>
        {metricas.map((m) => {
          const aviso = avisoDe(servidor, m.clave);
          return (
            <div key={m.clave} className="flex flex-col gap-[2px]">
              {/* Métrica y su escala */}
              <div className={`mb-1 flex items-center gap-3 ${SANGRIA}`}>
                <span className="text-xs font-medium text-text">{m.etiqueta}</span>
                <span className="flex items-center gap-1.5 font-mono text-[10px] text-light">
                  0 {m.unidad}
                  <span aria-hidden className="h-1.5 w-16 rounded-sm sm:w-24" style={{ backgroundImage: DEGRADADO }} />
                  aviso {aviso} {m.unidad}
                </span>
              </div>
              {TIPOS_DIA.map((tipo) => (
                <div key={tipo.etiqueta} className="flex items-center gap-[2px]">
                  <span className={`${COLUMNA} shrink-0 truncate pr-2 text-xs text-light`} title={tipo.etiqueta}>
                    <span className="sm:hidden">{tipo.corta}</span>
                    <span className="hidden sm:inline">{tipo.etiqueta}</span>
                  </span>
                  {HORAS.map((h) => {
                    const numero = tipo.desplazamiento + h;
                    return (
                      <Celda
                        key={h}
                        franja={buscar(m.clave, numero)}
                        aviso={aviso}
                        actual={numero === datos.franja_actual}
                        elegida={elegida.metrica === m.clave && elegida.franja === numero}
                        onElegir={() => setEleccion({ metrica: m.clave, franja: numero })}
                      />
                    );
                  })}
                </div>
              ))}
            </div>
          );
        })}

        {/* Detalle de la celda elegida (por defecto, la hora actual) */}
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 border-t border-border pt-3 text-xs">
          <span className="font-medium text-title">
            {infoElegida.etiqueta} · {franjaElegida?.descripcion ?? `franja ${elegida.franja}`}
            {elegida.franja === datos.franja_actual && <span className="ml-1.5 font-normal text-light">(ahora)</span>}
          </span>
          {franjaElegida && <span className="font-mono text-light">mediana {formatoNumero(franjaElegida.q50)} {infoElegida.unidad}</span>}
          <span className={`font-mono ${estado.clase}`}>{estado.texto}</span>
          <span className="ml-auto flex items-center gap-1.5 text-light">
            <span aria-hidden className="inline-block h-2.5 w-2.5 rounded-sm bg-raised" /> aún aprendiendo o irregular
          </span>
          <span className="w-full text-light">Cada casilla es lo normal de esa hora (mediana de las últimas 4 semanas, hora peninsular).</span>
        </div>
      </div>
    </Panel>
  );
}
