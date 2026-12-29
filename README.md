# HoloDock

**English** | [Türkçe](README.tr.md) | [Deutsch](README.de.md) | [Русский](README.ru.md)

A see-through neon dock for GNOME. It stays on top and shows up on the screens you choose.

![HoloDock in green, ice blue and graphite, icons growing under the pointer](docs/demo.gif)

![An electric current running along the dock](docs/current.gif)

## At a glance

- Transparent glass panel in hacker green, ice blue, graphite or any colour you pick
- Closed apps are holograms in the theme colour, open apps keep their own colours
- Icons grow and light up as the pointer passes
- Every few seconds something runs along the top edge: first a calm light, then an electric current
- On all screens, the primary one, or exactly the ones you tick
- Always above your windows, without covering them
- Small CPU and RAM gauge at the left end
- Uses your existing GNOME favourites
- English, Turkish, German and Russian, following your system language

## Install

Needs GNOME 49, 50 or 51 (Fedora 43, 44 or 45) on Wayland. No sudo.

**1.** Download and install:

```bash
git clone https://github.com/canyorg/holodock.git
bash holodock/install.sh
```

**2.** **Log out and back in.** The dock is there.

The installer turns off Dash to Dock, Dash to Panel and similar docks so you don't end up with two.

**Update:** go back to the folder you downloaded and run

```bash
cd holodock
git pull
bash install.sh
```

Then log out and back in.

**Remove:** this also turns your previous dock back on.

```bash
bash uninstall.sh
```

## How to use it

| Do this | To |
| --- | --- |
| Click | Open the app, switch to it, or minimise it |
| Click again with several windows open | Go to the next window |
| Middle click or Ctrl + click | Open a new window |
| Scroll on an icon | Step through its windows |
| Right-click an icon | Pin, unpin, quit |
| Drag an icon | Change the order, or pin a running app |
| Right-click an empty part of the dock | Choose screens, colour and settings |

If none of the screens you picked is connected, the dock moves to the primary one, so it never disappears.

## Change the colour

Right-click an empty part of the dock and choose **Hacker green**, **Ice blue** or **Graphite**. **Pick a colour…** opens a palette where you can take any colour. The change is instant.

![The three themes](docs/themes.png)

## Settings

Right-click an empty part of the dock and choose **HoloDock settings…**

- **Appearance:** colour, glass darkness, icon size, magnification, icon style, light and lightning, CPU / RAM gauge, trash
- **Screens:** where the dock appears, whether windows may go under it, whether it stays visible in fullscreen, gap at the bottom

## Good to know

- The dock sits at the bottom edge only.
- There is no auto-hide. It hides for fullscreen windows unless you tell it not to.
- The panel is transparent, so the wallpaper tints it a little. Raise **Glass darkness** for a purer colour.
- If something looks off, please open an issue with the output of `journalctl --user -b | grep -i holodock`.

## License

[MIT](LICENSE)
