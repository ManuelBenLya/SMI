import { guardarSesion, TOKEN_DEMO, type RolDemo } from './sesion';

/**
 * Modo demo: el panel funciona igual, pero las peticiones las responde una API simulada en el
 * navegador (src/demo) en lugar del backend. No gasta nada en Render ni en la base de datos y
 * los cambios solo duran mientras no se recargue la página.
 */

export type { RolDemo } from './sesion';

/** Día en que se generaron los informes PDF de ejemplo (public/demo/informes). */
export const FECHA_INFORMES_DEMO = '16/12/2026';

/**
 * Entra en la demo con el rol elegido. Por defecto empieza de cero; al cambiar de rol dentro de
 * la demo se conservan los cambios hechos.
 */
export async function entrarDemo(rol: RolDemo, { reiniciar = true }: { reiniciar?: boolean } = {}) {
  const demo = await import('@/demo/api');
  if (reiniciar) demo.reiniciarDemo();
  demo.registrarEntrada(rol);
  guardarSesion(TOKEN_DEMO[rol], demo.usuarioDemo(rol));
}
