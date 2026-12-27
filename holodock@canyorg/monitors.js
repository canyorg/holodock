import * as Main from 'resource:///org/gnome/shell/ui/main.js';

/** Connected monitors as [{connector, name, index}], left to right. */
export function listMonitors() {
    const manager = global.backend.get_monitor_manager();
    const found = [];
    for (const monitor of manager.get_monitors()) {
        const connector = monitor.get_connector();
        const index = manager.get_monitor_for_connector(connector);
        if (index < 0 || !Main.layoutManager.monitors[index])
            continue;
        found.push({connector, index, name: monitor.get_display_name() ?? connector});
    }
    const mons = Main.layoutManager.monitors;
    return found.sort((a, b) => mons[a.index].x - mons[b.index].x || mons[a.index].y - mons[b.index].y);
}

/** Indices of the monitors that should carry a dock. Never empty while a monitor exists. */
export function activeIndices(settings) {
    const primary = Main.layoutManager.primaryIndex;
    const all = Main.layoutManager.monitors.map((_, i) => i);
    switch (settings.get_string('monitor-mode')) {
    case 'primary':
        return primary >= 0 ? [primary] : [];
    case 'selected': {
        const wanted = settings.get_strv('monitors');
        const hits = listMonitors().filter(m => wanted.includes(m.connector)).map(m => m.index);
        // The chosen screen is unplugged: fall back so the dock never disappears.
        return hits.length ? [...new Set(hits)] : primary >= 0 ? [primary] : [];
    }
    default:
        return all;
    }
}
