#!/usr/bin/env bash
# Installs HoloDock for the current user. No sudo needed.
set -euo pipefail
case "${LANGUAGE:-${LC_ALL:-${LC_MESSAGES:-${LANG:-}}}}" in tr*) l=2 ;; de*) l=3 ;; ru*) l=4 ;; *) l=1 ;; esac
say() { echo "${!l}"; } # English, Turkish, German, Russian
here="$(cd "$(dirname "$0")" && pwd)"
uuid="holodock@canyorg"
exts="${HOME:?}/.local/share/gnome-shell/extensions"
state="${HOME:?}/.local/state/holodock"

[ "$(id -u)" -ne 0 ] || { say "Run it without sudo: bash install.sh" "sudo olmadan çalıştır: bash install.sh" "Ohne sudo ausführen: bash install.sh" "Запустите без sudo: bash install.sh"; exit 1; }
command -v gnome-shell >/dev/null || { say "GNOME not found; HoloDock only runs on GNOME." "GNOME bulunamadı; HoloDock sadece GNOME'da çalışır." "GNOME nicht gefunden; HoloDock läuft nur unter GNOME." "GNOME не найден; HoloDock работает только в GNOME."; exit 1; }
ver="$(gnome-shell --version | grep -oE '[0-9]+' | head -1)"
case "$ver" in
  49|50|51) ;;
  *) say "GNOME $ver is not supported (49, 50 and 51 are). Nothing was installed." "GNOME $ver desteklenmiyor (desteklenen: 49, 50, 51). Kurulum durduruldu." "GNOME $ver wird nicht unterstützt (nur 49, 50 und 51). Es wurde nichts installiert." "GNOME $ver не поддерживается (только 49, 50 и 51). Ничего не установлено."; exit 1 ;;
esac

# Overwrites HoloDock's own files and touches nothing else.
mkdir -p "$exts/$uuid" "$state"
cp -r "$here/$uuid/." "$exts/$uuid/"
if command -v glib-compile-schemas >/dev/null; then
  glib-compile-schemas "$exts/$uuid/schemas"
fi

python3 - "$uuid" "$state/disabled-docks" "$l" <<'PY'
import ast, os, subprocess, sys
uuid, saved, lang = sys.argv[1:]
S = "org.gnome.shell"
def get(k):
    out = subprocess.check_output(["gsettings", "get", S, k], text=True).strip()
    return ast.literal_eval(out.removeprefix("@as "))
def put(k, v):
    subprocess.check_call(["gsettings", "set", S, k, str(v)])
marks = ("dash-to-dock", "dash2dock", "dash-to-panel", "ubuntu-dock", "floating-dock")
on = get("enabled-extensions")
old = [e for e in on if any(m in e.lower() for m in marks)]
if old:
    before = open(saved).read().split() if os.path.exists(saved) else []
    with open(saved, "w") as f:
        f.write("\n".join(dict.fromkeys(before + old)))
    text = ("Turned off your old dock:", "Kapatılan eski dock:", "Altes Dock ausgeschaltet:", "Старый док отключён:")
    print(text[int(lang) - 1], ", ".join(old))
put("enabled-extensions", [e for e in on if e not in old and e != uuid] + [uuid])
put("disabled-extensions", [e for e in get("disabled-extensions") if e != uuid])
put("disable-user-extensions", "false")
PY
echo
say "HoloDock is installed. Log out and back in to see it." "HoloDock kuruldu. Oturumu kapatıp tekrar aç, dock gelecek." "HoloDock ist installiert. Melde dich ab und wieder an." "HoloDock установлен. Выйдите из сеанса и войдите снова."
say "Settings: right-click an empty part of the dock, or run: gnome-extensions prefs $uuid" "Ayarlar: dock'un boş yerine sağ tıkla, ya da: gnome-extensions prefs $uuid" "Einstellungen: Rechtsklick auf eine freie Stelle im Dock oder: gnome-extensions prefs $uuid" "Настройки: правый клик по пустому месту дока или: gnome-extensions prefs $uuid"
