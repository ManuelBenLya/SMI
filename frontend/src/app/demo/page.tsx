"use client";

import { Suspense, useEffect, useRef } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Activity, Loader2 } from 'lucide-react';

import { NOMBRE_PRODUCTO } from '@/config';
import { entrarDemo } from '@/services/demo';

/**
 * Enlace directo a la demo (/demo, o /demo?rol=tecnico): entra sin pasar por el login.
 * Pensado para compartirlo, por ejemplo desde un portfolio.
 */
function Entrada() {
  const router = useRouter();
  const rol = useSearchParams().get('rol') === 'tecnico' ? 'tecnico' : 'admin';
  const iniciada = useRef(false);

  useEffect(() => {
    // En desarrollo React monta los efectos dos veces: la demo solo se prepara una
    if (iniciada.current) return;
    iniciada.current = true;
    entrarDemo(rol).then(
      () => router.replace('/dashboard'),
      () => router.replace('/login'),
    );
  }, [rol, router]);

  return null;
}

export default function DemoPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-body p-4">
      <div className="flex items-center gap-2.5">
        <Activity size={22} className="text-main" aria-hidden="true" />
        <span className="font-mono text-xl font-bold tracking-[0.06em] text-title">{NOMBRE_PRODUCTO}</span>
      </div>
      <p className="flex items-center gap-2 text-sm text-light" role="status">
        <Loader2 size={16} className="animate-spin text-main" aria-hidden="true" />
        Preparando la demo…
      </p>
      <Suspense fallback={null}>
        <Entrada />
      </Suspense>
    </div>
  );
}
