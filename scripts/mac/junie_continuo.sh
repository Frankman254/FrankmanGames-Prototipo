#!/usr/bin/env bash
# Ejecuta Junie en bucle, en modo no interactivo, con una tarea de la cola por vuelta.
# En modo interactivo Junie cierra el turno al acabar algo y espera respuesta;
# este bucle la relanza hasta vaciar la cola, agotar el tiempo o el número de vueltas.
#
# Uso (desde la raíz del repo):
#   MODELO=claude-sonnet-5-5 ESFUERZO=high scripts/mac/junie_continuo.sh [cola] [reglas]
# Variables opcionales:
#   MODELO=...     --model (vacío = el configurado en Junie). Lista: `junie list-models`
#   ESFUERZO=...   --effort; Junie sólo lo acepta junto con MODELO
#   HORAS=10       tiempo máximo total
#   VUELTAS=30     máximo de ejecuciones de Junie
#   RESERVA=...    tareas preaprobadas que rellenan la cola vacía (work/prompts-noche/RESERVA_JUNIE.md)
#   PASOS=400      --max-steps por ejecución
#   MINIMO=60      una vuelta más corta (segundos) se trata como fallo de arranque
#                  y detiene el bucle sin marcar nada en la cola
set -u
cd "$(dirname "$0")/../.."

COLA="${1:-work/prompts-noche/COLA_JUNIE.md}"
REGLAS="${2:-work/prompts-noche/JUNIE.md}"
HORAS="${HORAS:-10}"
VUELTAS="${VUELTAS:-30}"
PASOS="${PASOS:-400}"
MINIMO="${MINIMO:-60}"
LOGS="work/prompts-noche/logs"
mkdir -p "$LOGS"

[ -f "$COLA" ] || { echo "No existe la cola: $COLA"; exit 1; }
[ -f "$REGLAS" ] || { echo "No existen las reglas: $REGLAS"; exit 1; }
if [ -n "${ESFUERZO:-}" ] && [ -z "${MODELO:-}" ]; then
  echo "ESFUERZO necesita MODELO (Junie no acepta --effort sin --model). Ver: junie list-models"; exit 1
fi

# Sin reserva por defecto desde 2026-12-01: con la cola vacía, el bucle para.
RESERVA="${RESERVA:-}"
fin=$(( $(date +%s) + HORAS * 3600 ))
abiertas() { grep -c '^- \[ \]' "$COLA" || true; }
# Cola vacía: se pasan a la cola las 10 primeras tareas abiertas de la reserva (preaprobadas por
# el coordinador) y se marcan «[>]» allí, para que Junie no se quede sin trabajo a media noche.
rellenar() {
  [ -f "$RESERVA" ] || return 1
  local n
  n=$(grep -c '^- \[ \]' "$RESERVA" || true)
  [ "$n" -gt 0 ] || return 1
  { echo; echo "## Reserva pasada a la cola el $(date +%Y-%m-%d\ %H:%M) (de ${RESERVA})"; grep '^- \[ \]' "$RESERVA" | head -n 10; } >>"$COLA"
  local k=0 l
  for l in $(grep -n '^- \[ \]' "$RESERVA" | head -n 10 | cut -d: -f1); do
    sed -i '' "${l}s/^- \[ \]/- [>]/" "$RESERVA"; k=$((k + 1))
  done
  echo "[$(date +%H:%M)] Cola vacía: ${k} tareas de la reserva pasadas a la cola."
}
primera() { grep -m1 '^- \[ \]' "$COLA" | cut -c7- | cut -c1-80; }

extra=()
[ -n "${MODELO:-}" ] && extra+=(--model="$MODELO")
[ -n "${ESFUERZO:-}" ] && extra+=(--effort="$ESFUERZO")

vuelta=0
intentos=0
anterior=""
while [ "$vuelta" -lt "$VUELTAS" ] && [ "$(date +%s)" -lt "$fin" ]; do
  if [ "$(abiertas)" -eq 0 ]; then rellenar || break; fi
  tarea="$(primera)"
  if [ "$tarea" = "$anterior" ]; then intentos=$((intentos + 1)); else intentos=1; anterior="$tarea"; fi
  if [ "$intentos" -gt 2 ]; then
    # Dos vueltas completas sin cerrar la misma tarea: se marca bloqueada y se sigue.
    linea=$(grep -n -m1 '^- \[ \]' "$COLA" | cut -d: -f1)
    sed -i '' "${linea}s/^- \[ \]/- [!]/; ${linea}s/\$/ — BLOQUEADA: dos ejecuciones sin cerrarla (ver logs)/" "$COLA"
    echo "[$(date +%H:%M)] Bloqueada tras 2 intentos: $tarea"
    continue
  fi
  vuelta=$((vuelta + 1))
  log="$LOGS/$(date +%Y%m%d-%H%M%S)-v${vuelta}.log"
  echo "[$(date +%H:%M)] Vuelta $vuelta (intento $intentos): $tarea  → $log"
  inicio=$(date +%s)
  # El buscador de Junie respeta .gitignore y work/ está ignorado: no ve las casillas de la cola.
  # Se le da la tarea ya localizada (línea y texto) para que no dependa de buscarla.
  # Variables con llaves: el bash 3.2 de macOS toma los bytes de «»/— como parte del nombre.
  nlinea=$(grep -n -m1 '^- \[ \]' "$COLA" | cut -d: -f1)
  texto=$(sed -n "${nlinea}p" "$COLA" | cut -c7-)
  junie --skip-update-check --act-as-interactive --max-steps="$PASOS" ${extra[@]+"${extra[@]}"} \
    --task="Trabajas sin supervisión: nadie responde preguntas. Las tareas de la cola están autorizadas por el creador: los lotes vigentes están en la sección «Lotes autorizados para Junie (vigentes)» de docs/TAREAS.md, y no se bloquea una tarea por falta de autorización si su lote aparece ahí. Lee y cumple ${REGLAS} (reglas del proyecto y del turno). Después abre ${COLA} (está en work/, ignorado por Git: ábrelo por su ruta, no lo busques) y haz SOLO la tarea de su línea ${nlinea}, la primera marcada '- [ ]': «${texto}». Lee también las líneas de debajo que la detallan. Trabaja hasta terminarla y verificarla (pruebas y, si se ve, captura de Electron en work/). Antes del commit cambia esa casilla a '- [x] … — commit «<título>» — <evidencia>' o a '- [!] … — BLOQUEADA: <motivo>' y actualiza TAREAS y BITACORA. Luego UN solo commit con el código, las pruebas, TAREAS y BITACORA, solo tus rutas, y git push origin master. ${COLA} está en work/ y NO se versiona: no la añadas a Git ni uses git add -f. Prohibido el commit aparte de docs ni el de una línea suelta. No toques las demás casillas ni empieces otra tarea." \
    >"$log" 2>&1
  salida=$?
  dura=$(( $(date +%s) - inicio ))
  echo "[$(date +%H:%M)] Fin vuelta $vuelta: salida $salida, ${dura}s. Abiertas: $(abiertas)"
  if [ "$dura" -lt "$MINIMO" ] && [ "$(primera)" = "$tarea" ]; then
    # Junie no llegó a trabajar (opción inválida, sesión caducada, sin red…).
    # No es culpa de la tarea: se para todo para no marcar la cola en falso.
    echo "Junie terminó en ${dura}s sin tocar la tarea. Se detiene el bucle. Últimas líneas del log:"
    tail -n 15 "$log"
    exit 2
  fi
done

echo "Terminado: $(abiertas) tareas abiertas, $vuelta vueltas. Cola: $COLA"
