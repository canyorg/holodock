import Adw from 'gi://Adw';
import Gdk from 'gi://Gdk';
import Gio from 'gi://Gio';
import Gtk from 'gi://Gtk';

import {ExtensionPreferences} from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

import {t} from './i18n.js';

export default class HoloDockPrefs extends ExtensionPreferences {
    fillPreferencesWindow(window) {
        const settings = this.getSettings();
        window.set_default_size(640, 760);
        // Keep the settings object alive as long as the window.
        window._settings = settings;
        window.add(this._lookPage(settings, window));
        window.add(this._screenPage(settings, window));
    }

    _lookPage(settings, window) {
        const page = new Adw.PreferencesPage({title: t('Appearance'), icon_name: 'applications-graphics-symbolic'});

        const color = new Adw.PreferencesGroup({title: t('Colour')});
        page.add(color);
        this._addThemes(color, settings, window);
        color.add(spin(settings, 'opacity', t('Glass darkness (%)'), t('0 is fully transparent'), 0, 100, 5));

        const icons = new Adw.PreferencesGroup({title: t('Icons')});
        page.add(icons);
        icons.add(combo(settings, 'icon-style', t('Icon style'), [
            ['smart', t('Smart')], ['color', t('Always in colour')], ['hologram', t('Always hologram')],
        ], t('Smart: open apps in colour, closed ones as holograms')));
        icons.add(spin(settings, 'icon-size', t('Icon size'), t('Shrinks by itself when it does not fit'), 24, 80, 2));
        icons.add(spin(settings, 'zoom', t('Magnification (%)'), t('Under the pointer. 100 turns it off'), 100, 200, 5));

        const extras = new Adw.PreferencesGroup({title: t('Details')});
        page.add(extras);
        extras.add(toggle(settings, 'sweep', t('Light and lightning'), t('A light and an electric current take turns along the top edge')));
        extras.add(toggle(settings, 'telemetry', t('CPU / RAM gauge'), t('At the left end of the dock')));
        extras.add(toggle(settings, 'show-trash', t('Trash'), null));
        return page;
    }

    _addThemes(group, settings, window) {
        const checks = new Map();
        let first = null;
        const addRow = (name, title, subtitle, onActivate) => {
            const check = new Gtk.CheckButton({valign: Gtk.Align.CENTER, can_target: false, can_focus: false});
            if (first)
                check.set_group(first);
            first ??= check;
            checks.set(name, check);
            const row = new Adw.ActionRow({title, subtitle, activatable: true});
            row.add_prefix(check);
            row.connect('activated', onActivate);
            group.add(row);
            return row;
        };
        for (const [name, title] of [
            ['matrix', t('Hacker green')], ['ice', t('Ice blue')], ['graphite', t('Graphite')],
        ])
            addRow(name, title, '', () => settings.set_string('theme', name));

        const swatch = new Gtk.ColorDialogButton({
            dialog: new Gtk.ColorDialog({with_alpha: false}),
            valign: Gtk.Align.CENTER,
            can_target: false,
            can_focus: false,
        });
        const current = () => {
            const rgba = new Gdk.RGBA();
            rgba.parse(settings.get_string('custom-color'));
            return rgba;
        };
        let picking = false;
        const pick = () => {
            if (picking)
                return;
            picking = true;
            const dialog = new Gtk.ColorDialog({with_alpha: false, title: t('Pick a colour…')});
            dialog.choose_rgba(window, current(), null, (_d, res) => {
                picking = false;
                let c;
                try {
                    c = dialog.choose_rgba_finish(res);
                } catch {
                    return; // cancelled: keep the current theme
                }
                const hex = [c.red, c.green, c.blue]
                    .map(v => Math.round(v * 255).toString(16).padStart(2, '0')).join('');
                settings.set_string('custom-color', `#${hex}`);
                settings.set_string('theme', 'custom');
            });
        };
        addRow('custom', t('Pick a colour…'), t('Any colour you like'), pick).add_suffix(swatch);

        const sync = () => {
            checks.get(settings.get_string('theme'))?.set_active(true);
            swatch.set_rgba(current());
        };
        sync();
        // The dock menu asks for the dialog through this flag.
        const pickIfAsked = () => {
            if (!settings.get_boolean('pick-color'))
                return;
            settings.set_boolean('pick-color', false);
            pick();
        };
        const ids = [
            settings.connect('changed::theme', sync),
            settings.connect('changed::custom-color', sync),
            settings.connect('changed::pick-color', pickIfAsked),
        ];
        window.connect('map', pickIfAsked);
        window.connect('close-request', () => {
            ids.forEach(id => settings.disconnect(id));
            return false;
        });
    }

    _screenPage(settings, window) {
        const page = new Adw.PreferencesPage({title: t('Screens'), icon_name: 'video-display-symbolic'});

        const where = new Adw.PreferencesGroup({title: t('Which screen?')});
        page.add(where);
        where.add(combo(settings, 'monitor-mode', t('Show on'), [
            ['all', t('On all screens')], ['primary', t('On the primary screen only')], ['selected', t('On the screens I pick')],
        ]));

        const picks = new Adw.PreferencesGroup({
            title: t('Pick screens'),
            description: t('If none of them is connected, the dock moves to the primary screen.'),
        });
        page.add(picks);
        const monitors = Gdk.Display.get_default().get_monitors();
        let rows = [];
        const fill = () => {
            rows.forEach(r => picks.remove(r));
            rows = [];
            const list = [];
            for (let i = 0; i < monitors.get_n_items(); i++)
                list.push(monitors.get_item(i));
            list.sort((a, b) => a.geometry.x - b.geometry.x || a.geometry.y - b.geometry.y);
            list.forEach((m, i) => {
                const {width, height} = m.geometry;
                const row = new Adw.SwitchRow({
                    title: `${t('Screen')} ${i + 1}: ${m.description ?? m.model ?? m.connector}`,
                    subtitle: `${m.connector} · ${width}×${height}`,
                    use_markup: false,
                    active: settings.get_strv('monitors').includes(m.connector),
                });
                row.connect('notify::active', () => {
                    const rest = settings.get_strv('monitors').filter(c => c !== m.connector);
                    const next = row.active ? [...rest, m.connector] : rest;
                    if (next.length !== settings.get_strv('monitors').length)
                        settings.set_strv('monitors', next);
                });
                picks.add(row);
                rows.push(row);
            });
        };
        fill();
        const listId = monitors.connect('items-changed', fill);
        const sync = () => {
            picks.sensitive = settings.get_string('monitor-mode') === 'selected';
        };
        sync();
        const modeId = settings.connect('changed::monitor-mode', sync);
        window.connect('close-request', () => {
            monitors.disconnect(listId);
            settings.disconnect(modeId);
            return false;
        });

        const top = new Adw.PreferencesGroup({title: t('Behaviour')});
        page.add(top);
        top.add(toggle(settings, 'reserve-space', t('Keep windows clear of the dock'),
            t('When off, the dock floats above windows')));
        top.add(toggle(settings, 'above-fullscreen', t('Stay on top in fullscreen'), t('Also visible over videos and games')));
        top.add(spin(settings, 'bottom-margin', t('Gap at the bottom'), null, 0, 60, 2));
        return page;
    }
}

function combo(settings, key, title, options, subtitle = '') {
    const row = new Adw.ComboRow({title, subtitle, model: Gtk.StringList.new(options.map(o => o[1]))});
    const index = () => Math.max(0, options.findIndex(o => o[0] === settings.get_string(key)));
    row.selected = index();
    row.connect('notify::selected', () => {
        const value = options[row.selected]?.[0];
        if (value && value !== settings.get_string(key))
            settings.set_string(key, value);
    });
    settings.connect(`changed::${key}`, () => {
        row.selected = index();
    });
    return row;
}

function spin(settings, key, title, subtitle, lower, upper, step) {
    const row = new Adw.SpinRow({
        title,
        subtitle: subtitle ?? '',
        adjustment: new Gtk.Adjustment({lower, upper, step_increment: step, page_increment: step * 2}),
    });
    settings.bind(key, row, 'value', Gio.SettingsBindFlags.DEFAULT);
    return row;
}

function toggle(settings, key, title, subtitle) {
    const row = new Adw.SwitchRow({title, subtitle: subtitle ?? ''});
    settings.bind(key, row, 'active', Gio.SettingsBindFlags.DEFAULT);
    return row;
}
