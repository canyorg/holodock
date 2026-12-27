import GLib from 'gi://GLib';

const decoder = new TextDecoder();

function read(path) {
    try {
        return decoder.decode(GLib.file_get_contents(path)[1]);
    } catch {
        return '';
    }
}

/** Samples CPU and memory load (0..1) and hands them to a callback. */
export class Telemetry {
    constructor(callback) {
        this._callback = callback;
        this._last = null;
        this._sample();
        this._id = GLib.timeout_add_seconds(GLib.PRIORITY_LOW, 2, () => {
            this._sample();
            return GLib.SOURCE_CONTINUE;
        });
    }

    _sample() {
        const cpu = read('/proc/stat').split('\n', 1)[0].trim().split(/\s+/).slice(1, 9).map(Number);
        let load = 0;
        if (cpu.length >= 5) {
            const idle = cpu[3] + cpu[4];
            const total = cpu.reduce((a, b) => a + b, 0);
            if (this._last && total > this._last.total)
                load = 1 - (idle - this._last.idle) / (total - this._last.total);
            this._last = {idle, total};
        }
        const mem = read('/proc/meminfo');
        const get = key => Number(new RegExp(`^${key}:\\s+(\\d+)`, 'm').exec(mem)?.[1] ?? 0);
        const total = get('MemTotal');
        const used = total ? 1 - get('MemAvailable') / total : 0;
        const clamp = v => Math.min(1, Math.max(0, v));
        this._callback(clamp(load), clamp(used));
    }

    destroy() {
        if (this._id)
            GLib.source_remove(this._id);
        this._id = 0;
        this._callback = null;
    }
}
