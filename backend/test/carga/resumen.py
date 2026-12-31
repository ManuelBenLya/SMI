"""
Resume una prueba escalonada: una fila por escalón con las lecturas de los agentes, el panel y los errores.

    python test/carga/resumen.py resultados.jsonl

Tiempos en milisegundos. «Lecturas/s» son las lecturas atendidas (cada agente envía una cada 5 s, así que
lo esperado es agentes / 5); «Errores» cuenta todas las peticiones del escalón, también las del panel.
"""
import json
import os
import sys


def ms(valor):
    return "-" if valor is None else f"{valor:.0f}"


def main():
    if len(sys.argv) != 2:
        sys.exit("Uso: resumen.py resultados.jsonl")
    if not os.path.exists(sys.argv[1]):
        sys.exit(f"No existe {sys.argv[1]}: la prueba no llegó a guardar ningún escalón.")
    with open(sys.argv[1], encoding="utf-8") as f:
        filas = [json.loads(linea) for linea in f if linea.strip()]

    print(f"{'Agentes':>7} {'Lecturas/s':>10} {'Esperadas':>9} {'p50':>7} {'p95':>7} {'p99':>7} {'Errores':>8} "
          f"{'Panel p95':>9}  Errores más frecuentes")
    for fila in filas:
        peticiones = fila["peticiones"]
        lectura = peticiones.get("agente: lectura", {})
        total = sum(p["n"] for p in peticiones.values())
        fallos = sum(p["fallos"] for p in peticiones.values())
        panel = [p["p95"] for nombre, p in peticiones.items() if nombre.startswith("panel")]
        errores = "; ".join(f"{texto} (x{n})" for texto, n in fila["errores"].items())
        print(f"{fila['agentes']:>7} {lectura.get('rps', 0):>10.2f} {fila['agentes'] / 5:>9.1f} {ms(lectura.get('p50')):>7} "
              f"{ms(lectura.get('p95')):>7} {ms(lectura.get('p99')):>7} {100 * fallos / max(1, total):>7.1f}% "
              f"{ms(max(panel) if panel else None):>9}  {errores[:120]}")


if __name__ == "__main__":
    main()
