#!/usr/bin/env bash
# Corre un agente uak sin supervisión hasta el freeze: toma la siguiente tarea, la lleva a REVIEW,
# revisa lo que le asignen, hace merge de lo aprobado y repite. Uso:
#   bash scripts/uak-night.sh fer-1 [permission-mode]
# Logs en <git dir>/uak-night/<agente>.log (nunca se commitean).
set -u
AGENT=${1:?uso: uak-night.sh AGENTE [permission-mode]}
MODE=${2:-acceptEdits}
ROOT=$(git rev-parse --show-toplevel) || exit 1
cd "$ROOT" || exit 1
LOGDIR="$(git rev-parse --git-common-dir)/uak-night"
mkdir -p "$LOGDIR"
LOG="$LOGDIR/$AGENT.log"
FREEZE=$(sed -n 's/^Freeze-Epoch: *//p' .uak/PROJECT.md | head -1)
IDLE=0

PROMPT="Eres el agente $AGENT de uak y trabajas solo, de noche: nadie va a contestar preguntas.
1. Corre: bash .uak/bin/uak next
2. Si te toca una revisión, corre /uak-review y registra approve o reject.
3. Si una tarea tuya está aprobada, corre: bash .uak/bin/uak merge ID
4. Si hay una tarea disponible, corre /uak-start con ella. Luego no pares: escribe sus Tests y míralos fallar (uak red ID), corre /uak-loop en cada criterio hasta que Verify esté verde, haz commit y push de tu rama feat/, y entrégala con uak done ID --pr URL --evidence '...'.
Nunca pidas confirmación al humano: decide con IDEA.md, .uak/PROJECT.md y web/DESIGN.md, y deja tus supuestos con uak decision. Si algo te bloquea de verdad, marca la tarea BLOCKED con el motivo y termina.
Al final escribe una sola línea: WORKED ID, REVIEWED ID, MERGED ID o IDLE (motivo)."

while [ "$(date +%s)" -lt "${FREEZE:-0}" ]; do
  echo "=== $(date '+%F %T') $AGENT ===" >> "$LOG"
  OUT=$(UAK_AGENT=$AGENT claude -p "$PROMPT" --permission-mode "$MODE" 2>&1)
  printf '%s\n' "$OUT" >> "$LOG"
  case "$(printf '%s\n' "$OUT" | tail -3)" in
    *IDLE*) IDLE=$((IDLE + 1)); sleep $((IDLE < 6 ? IDLE * 120 : 900)) ;;
    *) IDLE=0; sleep 20 ;;
  esac
done
echo "=== $(date '+%F %T') $AGENT: freeze alcanzado, me detengo ===" >> "$LOG"
