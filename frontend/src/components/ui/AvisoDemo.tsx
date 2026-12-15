"use client";

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeftRight, Code, Loader2, LogOut } from 'lucide-react';

import { URL_REPOSITORIO } from '@/config';
import { entrarDemo } from '@/services/demo';
import { cerrarSesion, type RolDemo } from '@/services/sesion';

/** Franja que recuerda que es la demo, con el cambio de rol y la salida. */
export default function AvisoDemo({ rol }: { rol: RolDemo }) {
  const router = useRouter();
  const [cambiando, setCambiando] = useState(false);
  const otro: RolDemo = rol === 'admin' ? 'tecnico' : 'admin';

  const cambiarRol = async () => {
    setCambiando(true);
    try {
      // Se conservan los cambios hechos: así se ve, por ejemplo, un servidor recién asignado al técnico
      await entrarDemo(otro, { reiniciar: false });
      router.push('/dashboard');
    } finally {
      setCambiando(false);
    }
  };

  // Como «Cerrar sesión»: el guardia del panel lleva al inicio de sesión, donde sigue el acceso a la demo
  const salir = () => {
    cerrarSesion();
    router.push('/login');
  };

  return (
    <div className="mx-auto mb-5 flex max-w-[1500px] flex-wrap items-center gap-x-4 gap-y-2 rounded border border-main/30 bg-main/10 px-4 py-2.5 text-sm">
      <span className="rounded-sm bg-main px-1.5 py-0.5 font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-body">Demo</span>
      <span className="min-w-0 flex-1 text-text">
        Estás viendo el panel como <strong className="font-medium text-title">{rol === 'admin' ? 'administrador' : 'técnico'}</strong> de una
        empresa ficticia. Los datos se simulan en tu navegador y nada de lo que cambies se guarda.
      </span>
      <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <button onClick={cambiarRol} disabled={cambiando} className="inline-flex items-center gap-1.5 text-main hover:underline disabled:opacity-60">
          {cambiando ? <Loader2 size={14} className="animate-spin" /> : <ArrowLeftRight size={14} aria-hidden="true" />}
          Ver como {otro === 'admin' ? 'administrador' : 'técnico'}
        </button>
        <a href={URL_REPOSITORIO} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-light hover:text-title">
          <Code size={14} aria-hidden="true" /> Código
        </a>
        <button onClick={salir} className="inline-flex items-center gap-1.5 text-light hover:text-title">
          <LogOut size={14} aria-hidden="true" /> Salir
        </button>
      </span>
    </div>
  );
}
