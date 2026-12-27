// Colour palettes. `accent` is the neon line, `bright` the hot core, `glass` the tint.
const PALETTES = {
    matrix: {accent: [46, 255, 113], bright: [200, 255, 214], glass: [2, 16, 9]},
    ice: {accent: [96, 210, 255], bright: [226, 247, 255], glass: [5, 15, 26]},
    graphite: {accent: [158, 165, 176], bright: [240, 242, 245], glass: [11, 12, 14]},
};

export function parseHex(hex) {
    const m = /^#?([0-9a-f]{6})$/i.exec(hex ?? '');
    if (!m)
        return [176, 108, 255];
    const n = parseInt(m[1], 16);
    return [n >> 16 & 255, n >> 8 & 255, n & 255];
}

export function getPalette(settings) {
    const name = settings.get_string('theme');
    if (PALETTES[name])
        return PALETTES[name];
    const accent = parseHex(settings.get_string('custom-color'));
    return {
        accent,
        bright: accent.map(c => Math.round(c + (255 - c) * 0.72)),
        glass: accent.map(c => Math.round(c * 0.07 + 2)),
    };
}

export const css = ([r, g, b], a = 1) => `rgba(${r},${g},${b},${a})`;
