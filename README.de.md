# HoloDock

[English](README.md) | [Türkçe](README.tr.md) | **Deutsch** | [Русский](README.ru.md)

Ein durchsichtiges Neon-Dock für GNOME. Es bleibt immer oben und erscheint auf den Bildschirmen, die du auswählst.

![HoloDock in Grün, Eisblau und Graphit, die Symbole wachsen unter dem Mauszeiger](docs/demo.gif)

![Ein Stromstoß läuft über das Dock](docs/current.gif)

## Auf einen Blick

- Transparentes Glas in Hacker-Grün, Eisblau, Graphit oder jeder Farbe, die du wählst
- Geschlossene Apps sind Hologramme in der Farbe des Themas, offene behalten ihre eigenen Farben
- Symbole wachsen und leuchten auf, wenn der Mauszeiger vorbeikommt
- Alle paar Sekunden läuft etwas über die Oberkante: erst ein ruhiges Licht, dann ein Stromstoß
- Auf allen Bildschirmen, nur auf dem Hauptbildschirm oder genau auf den ausgewählten
- Immer über den Fenstern, ohne sie zu verdecken
- Kleine CPU- und RAM-Anzeige am linken Ende
- Übernimmt deine GNOME-Favoriten
- Deutsch, Englisch, Türkisch und Russisch, je nach Systemsprache

## Installation

Benötigt GNOME 49, 50 oder 51 (Fedora 43, 44 oder 45) unter Wayland. Kein sudo nötig.

**1.** Herunterladen und installieren:

```bash
git clone https://github.com/canyorg/holodock.git
bash holodock/install.sh
```

**2.** **Abmelden und wieder anmelden.** Das Dock ist da.

Damit du nicht zwei Docks hast, schaltet die Installation Dash to Dock, Dash to Panel und ähnliche aus.

**Aktualisieren:** im heruntergeladenen Ordner ausführen

```bash
cd holodock
git pull
bash install.sh
```

Danach ab- und wieder anmelden.

**Entfernen:** schaltet auch dein altes Dock wieder ein.

```bash
bash uninstall.sh
```

## Bedienung

| Aktion | Wirkung |
| --- | --- |
| Klick | App öffnen, in den Vordergrund holen oder minimieren |
| Erneuter Klick bei mehreren Fenstern | Zum nächsten Fenster |
| Mittelklick oder Strg + Klick | Neues Fenster öffnen |
| Mausrad auf einem Symbol | Durch die Fenster der App blättern |
| Rechtsklick auf ein Symbol | Anheften, lösen, beenden |
| Symbol ziehen | Reihenfolge ändern oder laufende App anheften |
| Rechtsklick auf eine freie Stelle im Dock | Bildschirme, Farbe und Einstellungen |

Ist keiner der gewählten Bildschirme angeschlossen, wechselt das Dock zum Hauptbildschirm. Es verschwindet also nie.

## Farbe ändern

Klicke mit der rechten Maustaste auf eine freie Stelle im Dock und wähle **Hacker-Grün**, **Eisblau** oder **Graphit**. **Farbe wählen…** öffnet eine Palette für jede beliebige Farbe. Die Änderung ist sofort sichtbar.

![Die drei Themen](docs/themes.png)

## Einstellungen

Rechtsklick auf eine freie Stelle im Dock, dann **HoloDock-Einstellungen…**

- **Aussehen:** Farbe, Glas-Tönung, Symbolgröße, Vergrößerung, Symbolstil, Licht und Strom, CPU-/RAM-Anzeige, Papierkorb
- **Bildschirme:** wo das Dock erscheint, ob Fenster darunter liegen dürfen, ob es im Vollbild sichtbar bleibt, Abstand unten

## Gut zu wissen

- Das Dock sitzt nur am unteren Rand.
- Es gibt kein automatisches Ausblenden. Bei Vollbildfenstern verschwindet es, das lässt sich in den Einstellungen ändern.
- Das Glas ist durchsichtig, darum färbt das Hintergrundbild etwas ab. Mit mehr **Glas-Tönung** wird die Farbe klarer.
- Wenn etwas nicht stimmt, öffne bitte ein Issue mit der Ausgabe von `journalctl --user -b | grep -i holodock`.

## Lizenz

[MIT](LICENSE)
