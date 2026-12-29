import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Shell from 'gi://Shell';
import St from 'gi://St';

import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as AppFavorites from 'resource:///org/gnome/shell/ui/appFavorites.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

import {Dock} from './dock.js';
import {activeIndices} from './monitors.js';
import {Telemetry} from './telemetry.js';
import {getPalette} from './theme.js';

const SWEEP_INTERVAL = 9;

export default class HoloDockExtension extends Extension {
    enable() {
        this._settings = this.getSettings();
        this._docks = [];
        this._runningOrder = [];
        this._rebuildId = 0;
        this._refreshId = 0;
        this._sweepId = 0;
        this._electric = false;
        this._trashFull = false;

        this._settings.connectObject('changed', (_s, key) => {
            if (key !== 'pick-color')
                this._queueRebuild();
        }, this);
        Main.layoutManager.connectObject('monitors-changed', () => this._queueRebuild(), this);
        St.ThemeContext.get_for_stage(global.stage).connectObject(
            'notify::scale-factor', () => this._queueRebuild(), this);

        const refresh = () => this._queueRefresh();
        Shell.AppSystem.get_default().connectObject(
            'app-state-changed', refresh, 'installed-changed', refresh, this);
        AppFavorites.getAppFavorites().connectObject('changed', refresh, this);
        Shell.WindowTracker.get_default().connectObject('notify::focus-app', refresh, this);
        global.display.connectObject(
            'window-created', refresh,
            'window-demands-attention', (_d, win) => this._attention(win),
            'window-marked-urgent', (_d, win) => this._attention(win), this);

        this._watchTrash();
        this._rebuild(true);
    }

    disable() {
        this._settings.disconnectObject(this);
        Main.layoutManager.disconnectObject(this);
        St.ThemeContext.get_for_stage(global.stage).disconnectObject(this);
        Shell.AppSystem.get_default().disconnectObject(this);
        AppFavorites.getAppFavorites().disconnectObject(this);
        Shell.WindowTracker.get_default().disconnectObject(this);
        global.display.disconnectObject(this);

        for (const key of ['_rebuildId', '_refreshId', '_sweepId']) {
            if (this[key])
                GLib.source_remove(this[key]);
            this[key] = 0;
        }
        this._trashCancel?.cancel();
        this._trashCancel = null;
        this._trashMonitor?.cancel();
        this._trashMonitor = null;

        this._clear();
        this._restoreOverviewDash();
        this._settings = null;
        this._runningOrder = null;
    }

    _clear() {
        this._telemetry?.destroy();
        this._telemetry = null;
        this._docks.forEach(d => d.destroy());
        this._docks = [];
    }

    _queueRebuild() {
        if (this._rebuildId)
            return;
        // Dragging a slider fires many changes; wait for it to calm down.
        this._rebuildId = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 120, () => {
            this._rebuildId = 0;
            this._rebuild(false);
            return GLib.SOURCE_REMOVE;
        });
    }

    _queueRefresh() {
        if (this._refreshId)
            return;
        this._refreshId = GLib.idle_add(GLib.PRIORITY_DEFAULT_IDLE, () => {
            this._refreshId = 0;
            this._refresh();
            return GLib.SOURCE_REMOVE;
        });
    }

    _rebuild(boot) {
        this._clear();
        const palette = getPalette(this._settings);
        const indices = activeIndices(this._settings);
        for (const index of indices) {
            this._docks.push(new Dock({
                monitor: Main.layoutManager.monitors[index],
                settings: this._settings,
                palette,
                openPrefs: () => this.openPreferences(),
            }));
        }
        this._refresh();
        if (boot)
            this._docks.forEach(d => d.boot());

        if (this._settings.get_boolean('telemetry') && this._docks.length) {
            this._telemetry = new Telemetry(
                (cpu, mem) => this._docks.forEach(d => d.setTelemetry(cpu, mem)));
        }

        if (this._sweepId)
            GLib.source_remove(this._sweepId);
        this._sweepId = 0;
        if (this._settings.get_boolean('sweep')) {
            this._sweepId = GLib.timeout_add_seconds(GLib.PRIORITY_LOW, SWEEP_INTERVAL, () => {
                // Take turns: a calm light, then an electric current.
                this._electric = !this._electric;
                this._docks.forEach(d => this._electric ? d.electrify() : d.sweep());
                return GLib.SOURCE_CONTINUE;
            });
        }

        // Our dock takes over the overview dash, but only where it is on screen.
        if (indices.includes(Main.layoutManager.primaryIndex))
            this._replaceOverviewDash();
        else
            this._restoreOverviewDash();
    }

    _replaceOverviewDash() {
        const {dash} = Main.overview;
        const primary = this._docks.find(d => d.monitor === Main.layoutManager.primaryMonitor);
        // Not dash.hide(): the shell keeps laying the dash out and logs errors when it is unmapped.
        // Not dash.opacity either: it goes back to 255 after a window is dragged in the overview.
        dash.set_clip(0, 0, 0, 0);
        Shell.util_set_hidden_from_pick(dash, true);
        dash.height = primary?.reservedHeight ?? 0;
        this._dashReplaced = true;
    }

    _restoreOverviewDash() {
        if (!this._dashReplaced)
            return;
        const {dash} = Main.overview;
        dash.height = -1;
        dash.remove_clip();
        Shell.util_set_hidden_from_pick(dash, false);
        this._dashReplaced = false;
    }

    _refresh() {
        const favorites = AppFavorites.getAppFavorites().getFavorites();
        const pinned = new Set(favorites.map(a => a.get_id()));
        const running = Shell.AppSystem.get_default().get_running().filter(a => !pinned.has(a.get_id()));

        // Keep icons where they are; newly started apps are appended on the right.
        const byId = new Map(running.map(a => [a.get_id(), a]));
        this._runningOrder = this._runningOrder.filter(id => byId.has(id));
        for (const id of byId.keys()) {
            if (!this._runningOrder.includes(id))
                this._runningOrder.push(id);
        }
        const others = this._runningOrder.map(id => byId.get(id));
        this._docks.forEach(d => d.setApps(favorites, others, this._trashFull));
    }

    _attention(win) {
        const app = Shell.WindowTracker.get_default().get_window_app(win);
        if (app)
            this._docks.forEach(d => d.attention(app.get_id()));
    }

    _watchTrash() {
        this._trashCancel = new Gio.Cancellable();
        const trash = Gio.File.new_for_uri('trash:///');
        const query = () => {
            trash.query_info_async('trash::item-count', Gio.FileQueryInfoFlags.NONE,
                GLib.PRIORITY_LOW, this._trashCancel, (file, res) => {
                    try {
                        const count = file.query_info_finish(res).get_attribute_uint32('trash::item-count');
                        this._trashFull = count > 0;
                        this._queueRefresh();
                    } catch {
                        // gvfs missing or extension disabled meanwhile: keep the empty icon.
                    }
                });
        };
        try {
            this._trashMonitor = trash.monitor_directory(Gio.FileMonitorFlags.NONE, null);
            this._trashMonitor.connect('changed', query);
        } catch {
            this._trashMonitor = null;
        }
        query();
    }
}
