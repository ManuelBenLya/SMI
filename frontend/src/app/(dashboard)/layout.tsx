"use client";

import { useEffect } from "react";

import AuthGuard from "@/components/AuthGuard";
import AvisoDemo from "@/components/ui/AvisoDemo";
import Sidebar from "@/components/ui/Sidebar";
import { useCarga } from "@/hooks/useCarga";
import { EVENTO_ALERTAS, getAlertasActivas } from "@/services/alertaService";
import { useRolDemo, useUsuarioActual } from "@/services/sesion";

function Marco({ children }: { children: React.ReactNode }) {
  const usuario = useUsuarioActual();
  const rolDemo = useRolDemo();
  // El contador de la barra lateral se refresca solo, en todas las páginas
  const alertas = useCarga(getAlertasActivas, `alertas-barra|${usuario?.id ?? ''}`, 30000);
  const { recargar } = alertas;
  useEffect(() => {
    window.addEventListener(EVENTO_ALERTAS, recargar);
    return () => window.removeEventListener(EVENTO_ALERTAS, recargar);
  }, [recargar]);
  return (
    <div className="flex min-h-screen flex-col bg-body md:h-screen md:flex-row md:overflow-hidden">
      <Sidebar
        alertasActivas={alertas.datos?.length ?? 0}
        alertasCriticas={(alertas.datos ?? []).filter((a) => a.gravedad === 'critico').length}
      />
      {/* Con otro usuario (en la demo se puede cambiar de rol) la página se vuelve a montar y recarga sus datos */}
      <main key={usuario?.id} className="min-w-0 flex-1 px-4 py-6 sm:px-8 sm:py-7 md:overflow-y-auto">
        {rolDemo && <AvisoDemo rol={rolDemo} />}
        {children}
      </main>
    </div>
  );
}

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthGuard>
      <Marco>{children}</Marco>
    </AuthGuard>
  );
}
