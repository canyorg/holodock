#!/usr/bin/env bash
# Removes HoloDock and turns your previous dock back on.
set -euo pipefail
uuid="holodock@canyorg"
saved="${HOME:?}/.local/state/holodock/disabled-docks"

python3 - "$uuid" "$saved" <<'PY'
import ast, os, subprocess, sys
uuid, saved = sys.argv[1:]
out = subprocess.check_output(["gsettings", "get", "org.gnome.shell", "enabled-extensions"], text=True).strip()
on = [e for e in ast.literal_eval(out.removeprefix("@as ")) if e != uuid]
if os.path.exists(saved):
    on += [e for e in open(saved).read().split() if e not in on]
    os.remove(saved)
subprocess.check_call(["gsettings", "set", "org.gnome.shell", "enabled-extensions", str(on)])
PY
gnome-extensions uninstall "$uuid" 2>/dev/null || true
case "${LANGUAGE:-${LC_ALL:-${LC_MESSAGES:-${LANG:-}}}}" in
  tr*) echo "HoloDock kaldırıldı, eski dock geri açıldı." ;;
  de*) echo "HoloDock ist entfernt, dein altes Dock ist wieder an." ;;
  ru*) echo "HoloDock удалён, прежний док снова включён." ;;
  *) echo "HoloDock is removed and your previous dock is back on." ;;
esac
