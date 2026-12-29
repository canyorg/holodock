import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import St from 'gi://St';
import cairo from 'cairo';
import Pango from 'gi://Pango';

import * as AppFavorites from 'resource:///org/gnome/shell/ui/appFavorites.js';
import * as DND from 'resource:///org/gnome/shell/ui/dnd.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';

import {Arc} from './arc.js';
import {AppItem, ActionItem} from './items.js';
import {listMonitors} from './monitors.js';
import {t} from './i18n.js';
import {css} from './theme.js';

const CUT = 14;          // size of the chamfered corners
const PAD_X = 16;
const PAD_Y = 9;
const GAP = 10;
const SEPARATOR = 17;
const TELEMETRY = 88;
const TIP_SPACE = 44;
const REACH = 2.3;       // how many icons the magnifier touches on each side

const animated = () => St.Settings.get().enable_animations;

export class Dock {
    constructor({monitor, settings, palette, openPrefs}) {
        this.monitor = monitor;
        this._settings = settings;
        this._palette = palette;
        this._openPrefs = openPrefs;
        this._scale = St.ThemeContext.get_for_stage(global.stage).scale_factor;
        this._items = new Map();
        this._slots = [];
        this._separators = [];
        this._amp = 0;            // magnifier strength 0..1
        this._px = 0;             // smoothed pointer position
        this._grow = 1;           // panel width factor for the boot animation
        this._growTarget = 1;
        this._load = [0, 0];
        this._hovered = null;
        this._menus = new Set();
        this._favCount = 0;
        this._destroyed = false;

        const S = this._scale;
        this._zoom = settings.get_int('zoom') / 100;
        this._margin = settings.get_int('bottom-margin') * S;
        this._hasTelemetry = settings.get_boolean('telemetry');
        this._iconSize = settings.get_int('icon-size');

        this._buildActors();
        this._applyMetrics();
    }

    // ---------------------------------------------------------------- actors

    _buildActors() {
        const {accent, bright, glass} = this._palette;

        this.actor = new St.Widget({name: 'holodock', reactive: false});
        this.actor._delegate = this;

        // Invisible bar that tells mutter how much room the dock needs.
        this._strut = new St.Widget({name: 'holodock-strut', reactive: false, opacity: 0});

        this._panel = new St.Button({
            style_class: 'holodock-panel',
            reactive: true,
            track_hover: true,
            button_mask: St.ButtonMask.SECONDARY ?? St.ButtonMask.THREE,
        });
        this._panel.connect('clicked', () => this.openDockMenu(this._panel));
        this._trackPointer(this._panel);
        this.actor.add_child(this._panel);

        this._frame = new St.DrawingArea({reactive: false});
        this._frame.connect('repaint', area => this._drawFrame(area));
        this.actor.add_child(this._frame);

        // The light that runs along the top edge now and then.
        this._sweep = new St.BoxLayout({reactive: false, opacity: 0, height: 2 * this._scale});
        const half = (from, to) => new St.Widget({
            width: 90 * this._scale,
            height: 2 * this._scale,
            style: `background-gradient-direction: horizontal;
                    background-gradient-start: ${from}; background-gradient-end: ${to};`,
        });
        this._sweep.add_child(half(css(bright, 0), css(bright, 1)));
        this._sweep.add_child(half(css(bright, 1), css(bright, 0)));
        this.actor.add_child(this._sweep);
        this._arc = new Arc(this._palette, this._scale);
        this.actor.add_child(this._arc.actor);

        if (this._hasTelemetry) {
            this._gauge = new St.DrawingArea({reactive: false});
            this._gauge.connect('repaint', area => this._drawGauge(area));
            this.actor.add_child(this._gauge);
        }

        this._dropMark = new St.Widget({
            reactive: false,
            visible: false,
            style: `background-color: ${css(bright)}; border-radius: 2px;
                    box-shadow: 0 0 10px 2px ${css(accent, 0.9)};`,
        });
        this.actor.add_child(this._dropMark);

        this._tip = new St.Label({
            style_class: 'holodock-tip',
            reactive: false,
            opacity: 0,
            style: `color: ${css(bright)}; background-color: ${css(glass, 0.92)};
                    border: 1px solid ${css(accent, 0.75)};
                    box-shadow: 0 0 12px 0 ${css(accent, 0.45)};`,
        });
        this._tip.clutter_text.ellipsize = Pango.EllipsizeMode.NONE;
        this.actor.add_child(this._tip);

        this._timeline = new Clutter.Timeline({actor: this.actor, duration: 1000, repeat_count: -1});
        this._timeline.connect('new-frame', () => this._tick(this._timeline.get_delta()));
        this.actor.connect('notify::mapped', () => {
            if (this.actor.mapped)
                this._layout();
            else
                this._timeline.stop();
        });

        const {layoutManager} = Main;
        const above = this._settings.get_boolean('above-fullscreen');
        // addChrome keeps us over every window but under app popups and menus.
        layoutManager.addChrome(this.actor, {
            affectsStruts: false,
            trackFullscreen: !above,
        });
        const {modalDialogGroup} = layoutManager;
        if (modalDialogGroup?.get_parent() === layoutManager.uiGroup)
            layoutManager.uiGroup.set_child_below_sibling(this.actor, modalDialogGroup);

        layoutManager.addChrome(this._strut, {
            affectsStruts: this._settings.get_boolean('reserve-space'),
            trackFullscreen: false,
        });
    }

    /** Pick the biggest icon size that still fits the monitor, then size everything. */
    _applyMetrics() {
        const S = this._scale;
        const cells = Math.max(1, this._slots.filter(s => s.item).length);
        const seps = this._slots.length - this._slots.filter(s => s.item).length;
        const fixed = 2 * PAD_X + seps * SEPARATOR + (this._hasTelemetry ? TELEMETRY : 0) + 24;
        const room = this.monitor.width / S - fixed;
        const growth = (this._zoom - 1) * REACH;
        const fit = Math.floor(room / (cells + growth)) - GAP;
        const icon = Math.max(16, Math.min(this._settings.get_int('icon-size'), fit));

        this._iconSize = icon;
        this._cell = (icon + GAP) * S;
        this._panelH = (icon + 2 * PAD_Y + 4) * S;
        this.reservedHeight = this._panelH + this._margin;

        const rise = Math.ceil((this._zoom - 1) * this._cell) + TIP_SPACE * S;
        const {x, y, width, height} = this.monitor;
        this._height = this._panelH + rise;
        this._top = rise;
        this.actor.set_size(width, this._height);
        this.actor.set_position(x, y + height - this._margin - this._height);

        this._strut.set_size(width, this.reservedHeight);
        this._strut.set_position(x, y + height - this.reservedHeight);

        this._panel.set_y(this._top);
        this._panel.set_height(this._panelH);
        this._frame.set_y(this._top);
        this._frame.set_height(this._panelH);
        this._sweep.set_y(this._top);
        this._gauge?.set_size(TELEMETRY * S, this._panelH);
        this._gauge?.set_y(this._top);
        this._dropMark.set_size(3 * S, this._panelH - 14 * S);
        this._dropMark.set_y(this._top + 7 * S);
    }

    // --------------------------------------------------------------- content

    setApps(favorites, running, trashFull) {
        const wanted = [];
        favorites.forEach(app => wanted.push(['app', app]));
        if (running.length) {
            if (wanted.length)
                wanted.push(['sep']);
            running.forEach(app => wanted.push(['app', app]));
        }
        wanted.push(['sep']);
        if (this._settings.get_boolean('show-trash'))
            wanted.push(['trash']);
        wanted.push(['grid']);

        const used = new Set();
        const slots = wanted.map(([kind, app]) => {
            if (kind === 'sep')
                return {item: null};
            const key = app ? app.get_id() : `:${kind}`;
            used.add(key);
            let item = this._items.get(key);
            if (!item) {
                item = this._createItem(kind, app);
                this._items.set(key, item);
            }
            return {item};
        });

        for (const [key, item] of this._items) {
            if (used.has(key))
                continue;
            if (this._hovered === item)
                this._hovered = null;
            this._items.delete(key);
            item.destroy();
        }

        this._slots = slots;
        this._favCount = favorites.length;

        const seps = slots.filter(s => !s.item).length;
        while (this._separators.length > seps)
            this._separators.pop().destroy();
        while (this._separators.length < seps)
            this._separators.push(this._createSeparator());

        this._applyMetrics();
        for (const item of this._items.values()) {
            item.setSize(this._iconSize, this._cell, this._panelH, this._top, this._zoom);
            item.sync();
        }
        this._items.get(':trash')?.setIconName(trashFull ? 'user-trash-full' : 'user-trash');
        this._computeBase();
        this._layout();
    }

    _createItem(kind, app) {
        const common = {
            palette: this._palette,
            iconStyle: this._settings.get_string('icon-style'),
            scale: this._scale,
        };
        let item;
        if (kind === 'app') {
            item = new AppItem({...common, app, dock: this});
        } else if (kind === 'trash') {
            item = new ActionItem({
                ...common,
                iconName: 'user-trash',
                label: t('Trash'),
                onClick: () => openTrash(),
                onMenu: it => this._openTrashMenu(it),
            });
        } else {
            item = new ActionItem({
                ...common,
                iconName: 'view-app-grid-symbolic',
                symbolic: true,
                label: t('Applications'),
                onClick: () => toggleAppGrid(),
                onMenu: it => this.openDockMenu(it.actor),
            });
        }
        item.actor.connect('notify::hover', () => {
            if (item.actor.hover)
                this._setHovered(item);
            else if (this._hovered === item)
                this._setHovered(null);
        });
        this._trackPointer(item.actor);
        this.actor.insert_child_below(item.actor, this._dropMark);
        return item;
    }

    _createSeparator() {
        const S = this._scale;
        const {accent} = this._palette;
        const sep = new St.Widget({
            reactive: false,
            width: S,
            style: `background-color: ${css(accent, 0.4)}; box-shadow: 0 0 6px 0 ${css(accent, 0.5)};`,
        });
        this.actor.insert_child_below(sep, this._dropMark);
        return sep;
    }

    // ------------------------------------------------- magnifier and layout

    _computeBase() {
        const S = this._scale;
        let x = PAD_X * S + (this._hasTelemetry ? TELEMETRY * S : 0);
        for (const slot of this._slots) {
            slot.w = slot.item ? this._cell : SEPARATOR * S;
            slot.x = x;
            x += slot.w;
        }
        this._baseW = x + PAD_X * S;
        this._baseX = Math.round((this.monitor.width - this._baseW) / 2);
    }

    _trackPointer(actor) {
        const wake = () => {
            this._wake();
            return Clutter.EVENT_PROPAGATE;
        };
        actor.connect('motion-event', wake);
        actor.connect('enter-event', wake);
        actor.connect('leave-event', wake);
    }

    _wake() {
        if (!this._destroyed && this.actor.mapped && !this._timeline.is_playing())
            this._timeline.start();
    }

    _pointer() {
        if (this._dragging || this._zoom <= 1)
            return null;
        const [gx, gy] = global.get_pointer();
        const x = gx - this.actor.x;
        const y = gy - this.actor.y;
        const left = this._panel.x;
        const right = left + this._panel.width;
        const top = this._top - this._amp * (this._zoom - 1) * this._cell;
        const inside = x >= left && x <= right && y >= top && y <= this._height;
        return inside ? x : null;
    }

    _tick(delta) {
        const dt = Math.min(delta, 50);
        const pointer = this._pointer();
        const target = pointer !== null || this._menus.size && this._amp > 0.5 ? 1 : 0;

        if (pointer !== null) {
            // _layout() pins the point under the pointer, so this is exact.
            const rest = pointer - this._baseX;
            const k = this._amp < 0.05 ? 1 : 1 - Math.exp(-dt / 45);
            this._px += (rest - this._px) * k;
            this._moving = Math.abs(rest - this._px) > 0.3;
        } else {
            this._moving = false;
        }

        this._amp += (target - this._amp) * (1 - Math.exp(-dt / 70));
        if (Math.abs(target - this._amp) < 0.004)
            this._amp = target;
        this._grow += (this._growTarget - this._grow) * (1 - Math.exp(-dt / 130));
        if (Math.abs(this._growTarget - this._grow) < 0.002)
            this._grow = this._growTarget;

        this._layout();
        if (!this._moving && this._amp === target && this._grow === this._growTarget)
            this._timeline.stop();
    }

    _layout() {
        if (this._destroyed || !this._slots.length)
            return;
        const S = this._scale;
        const range = REACH * this._cell;
        let shift = 0;
        let anchor = 0;
        for (const slot of this._slots) {
            const d = Math.abs(slot.x + slot.w / 2 - this._px) / range;
            const wave = d < 1 ? Math.cos(d * Math.PI / 2) ** 2 : 0;
            slot.s = slot.item ? 1 + (this._zoom - 1) * wave * this._amp : 1;
            slot.cx = slot.x + shift;
            slot.cw = slot.w * slot.s;
            const extra = slot.cw - slot.w;
            anchor += extra * Math.min(1, Math.max(0, (this._px - slot.x) / slot.w));
            shift += extra;
        }
        // Whatever is under the pointer stays under the pointer.
        this._originX = this._baseX - anchor;

        const full = this._baseW + shift;
        const w = Math.max(2 * CUT * S + 4, Math.round(full * this._grow));
        const x = Math.round(this._originX + (full - w) / 2);
        if (this._panel.x !== x || this._panel.width !== w) {
            this._panel.set_x(x);
            this._panel.set_width(w);
            this._frame.set_x(x);
            this._frame.set_width(w);
        }
        this._gauge?.set_x(Math.round(this._originX + PAD_X * S));

        let sep = 0;
        for (const slot of this._slots) {
            const cx = this._originX + slot.cx;
            if (slot.item) {
                // Snap to whole pixels at rest, stay smooth in motion.
                const mid = cx + slot.cw / 2 - slot.w / 2;
                slot.item.place(this._amp === 0 ? Math.round(mid) : mid, slot.s);
            } else {
                const line = this._separators[sep++];
                line.set_position(Math.round(cx + slot.w / 2), this._top + 14 * S);
                line.set_height(this._panelH - 28 * S);
            }
        }
        this._placeTip();
    }

    // --------------------------------------------------------------- tooltip

    _setHovered(item) {
        if (this._hovered === item)
            return;
        this._hovered?.setHovered(false);
        this._hovered = item;
        item?.setHovered(true);
        const show = item && !this._menus.size && !this._dragging;
        if (show)
            this._tip.text = item.label;
        this._tip.ease({
            opacity: show ? 255 : 0,
            duration: 130,
            mode: Clutter.AnimationMode.EASE_OUT_QUAD,
        });
        this._placeTip();
    }

    _placeTip() {
        const slot = this._hovered && this._slots.find(s => s.item === this._hovered);
        if (!slot)
            return;
        const [, w] = this._tip.get_preferred_width(-1);
        const [, h] = this._tip.get_preferred_height(-1);
        const mid = this._originX + slot.cx + slot.cw / 2;
        const x = Math.min(this.monitor.width - w - 4, Math.max(4, mid - w / 2));
        const lift = (slot.s - 1) * this._cell;
        this._tip.set_position(Math.round(x), Math.round(this._top - lift - h - 3 * this._scale));
    }

    // --------------------------------------------------------------- drawing

    _path(cr, w, h, o) {
        const c = CUT * this._scale;
        cr.newPath();
        cr.moveTo(o + c, o);
        cr.lineTo(w - o - c, o);
        cr.lineTo(w - o, o + c);
        cr.lineTo(w - o, h - o - c);
        cr.lineTo(w - o - c, h - o);
        cr.lineTo(o + c, h - o);
        cr.lineTo(o, h - o - c);
        cr.lineTo(o, o + c);
        cr.closePath();
    }

    _drawFrame(area) {
        const cr = area.get_context();
        const [w, h] = area.get_surface_size();
        const S = this._scale;
        const {accent, bright, glass} = this._palette;
        const rgba = (c, a) => [c[0] / 255, c[1] / 255, c[2] / 255, a];
        const alpha = this._settings.get_int('opacity') / 100;

        // Glass: lighter at the top, with a breath of the accent colour at the bottom.
        this._path(cr, w, h, 1.5 * S);
        cr.save();
        cr.clip();
        cr.setSourceRGBA(...rgba(glass, alpha));
        cr.paint();
        const fade = new cairo.LinearGradient(0, 0, 0, h);
        fade.addColorStopRGBA(0, ...rgba(accent, 0.10));
        fade.addColorStopRGBA(0.45, ...rgba(accent, 0.02));
        fade.addColorStopRGBA(1, ...rgba(accent, 0.13));
        cr.setSource(fade);
        cr.paint();
        cr.setSourceRGBA(...rgba(accent, 0.045));
        for (let y = 3 * S; y < h; y += 4 * S)
            cr.rectangle(0, Math.round(y), w, S);
        cr.fill();
        cr.restore();

        // Neon outline: a soft wide stroke under a thin one.
        cr.setLineWidth(4 * S);
        cr.setSourceRGBA(...rgba(accent, 0.10));
        this._path(cr, w, h, 2 * S);
        cr.stroke();
        const line = new cairo.LinearGradient(0, 0, w, 0);
        line.addColorStopRGBA(0, ...rgba(accent, 0.9));
        line.addColorStopRGBA(0.22, ...rgba(accent, 0.28));
        line.addColorStopRGBA(0.5, ...rgba(accent, 0.75));
        line.addColorStopRGBA(0.78, ...rgba(accent, 0.28));
        line.addColorStopRGBA(1, ...rgba(accent, 0.9));
        cr.setSource(line);
        cr.setLineWidth(1.2 * S);
        this._path(cr, w, h, 1.5 * S);
        cr.stroke();

        // Bright brackets on two opposite corners.
        const c = CUT * S;
        const o = 1.5 * S;
        cr.setSourceRGBA(...rgba(bright, 0.95));
        cr.setLineWidth(2 * S);
        cr.moveTo(o, o + c + 9 * S);
        cr.lineTo(o, o + c);
        cr.lineTo(o + c, o);
        cr.lineTo(o + c + 26 * S, o);
        cr.stroke();
        cr.moveTo(w - o, h - o - c - 9 * S);
        cr.lineTo(w - o, h - o - c);
        cr.lineTo(w - o - c, h - o);
        cr.lineTo(w - o - c - 26 * S, h - o);
        cr.stroke();

        // Ruler ticks in the middle of the lower edge.
        cr.setLineWidth(S);
        cr.setSourceRGBA(...rgba(accent, 0.55));
        for (let i = -6; i <= 6; i++) {
            const x = Math.round(w / 2 + i * 7 * S) + 0.5;
            cr.moveTo(x, h - o);
            cr.lineTo(x, h - o - (i % 3 === 0 ? 5 : 3) * S);
        }
        cr.stroke();
        cr.$dispose();
    }

    _drawGauge(area) {
        const cr = area.get_context();
        const [w, h] = area.get_surface_size();
        const S = this._scale;
        const {accent, bright} = this._palette;
        const rgba = (c, a) => [c[0] / 255, c[1] / 255, c[2] / 255, a];
        const n = 10;
        const barX = 26 * S;
        const step = (w - barX - 14 * S) / n;
        cr.selectFontFace('monospace', cairo.FontSlant.NORMAL, cairo.FontWeight.BOLD);
        cr.setFontSize(9.5 * S);
        ['CPU', 'RAM'].forEach((name, row) => {
            const y = Math.round(h / 2 + (row ? 5 : -13) * S);
            const value = this._load[row];
            cr.setSourceRGBA(...rgba(accent, 0.95));
            cr.moveTo(0, y + 8 * S);
            cr.showText(name);
            const lit = Math.max(1, Math.round(value * n));
            for (let i = 0; i < n; i++) {
                const hot = value > 0.85 && i < lit;
                cr.setSourceRGBA(...hot ? [1, 0.35, 0.3, 1]
                    : i < lit ? rgba(i === lit - 1 ? bright : accent, 0.95) : rgba(accent, 0.18));
                cr.rectangle(Math.round(barX + i * step), y, Math.max(2, step - 2 * S), 8 * S);
                cr.fill();
            }
        });
        cr.$dispose();
    }

    setTelemetry(cpu, mem) {
        this._load = [cpu, mem];
        this._gauge?.queue_repaint();
    }

    // ---------------------------------------------------------------- effects

    boot() {
        if (!animated())
            return;
        this._grow = 0;
        this._layout();
        this._wake();
        let i = 0;
        for (const {item} of this._slots)
            item?.materialize(260 + i++ * 22);
        if (this._gauge) {
            this._gauge.opacity = 0;
            this._gauge.ease({opacity: 255, delay: 500, duration: 400,
                mode: Clutter.AnimationMode.EASE_OUT_QUAD});
        }
    }

    sweep() {
        if (!animated() || !this.actor.mapped)
            return;
        const S = this._scale;
        const from = this._panel.x + CUT * S;
        const to = this._panel.x + this._panel.width - CUT * S - 180 * S;
        if (to <= from)
            return;
        this._sweep.remove_all_transitions();
        this._sweep.set({x: from, opacity: 0});
        this._sweep.ease({
            x: to,
            duration: 2400,
            mode: Clutter.AnimationMode.EASE_IN_OUT_SINE,
        });
        this._sweep.ease_property('opacity', 230, {
            duration: 900,
            mode: Clutter.AnimationMode.EASE_OUT_QUAD,
            onComplete: () => this._sweep.ease_property('opacity', 0, {
                delay: 500,
                duration: 900,
                mode: Clutter.AnimationMode.EASE_IN_QUAD,
            }),
        });
    }

    /** The other effect: an electric current along the same edge. */
    electrify() {
        if (!animated() || !this.actor.mapped)
            return;
        const S = this._scale;
        const from = this._panel.x + CUT * S;
        const to = this._panel.x + this._panel.width - CUT * S - this._arc.actor.width;
        if (to > from)
            this._arc.run(from, to, this._top + S);
    }

    attention(id) {
        this._items.get(id)?.hop(3);
    }

    // ------------------------------------------------------------------ menus

    /** Keeps the magnifier and tooltip in step with an open menu. */
    trackMenu(menu) {
        menu.connect('open-state-changed', (_m, open) => {
            if (open) {
                this._menus.add(menu);
                this._tip.opacity = 0;
            } else {
                this._menus.delete(menu);
                this._wake();
            }
        });
        menu.connect('destroy', () => {
            this._menus.delete(menu);
            this._wake();
        });
    }

    _popup(source, build) {
        this._menu?.destroy();
        const menu = new PopupMenu.PopupMenu(source, 0.5, St.Side.BOTTOM);
        this._menu = menu;
        menu.connect('destroy', () => {
            if (this._menu === menu)
                this._menu = null;
        });
        Main.uiGroup.add_child(menu.actor);
        menu.actor.hide();
        this._menuManager = new PopupMenu.PopupMenuManager(source);
        this._menuManager.addMenu(menu);
        this.trackMenu(menu);
        build(menu);
        menu.open();
    }

    openDockMenu(source) {
        this._popup(source, menu => {
            const s = this._settings;
            const radio = (title, on, action) => {
                const item = menu.addAction(title, action);
                item.setOrnament(on ? PopupMenu.Ornament.DOT : PopupMenu.Ornament.NONE);
                return item;
            };
            const mode = s.get_string('monitor-mode');

            menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem(t('Which screen?')));
            radio(t('All screens'), mode === 'all', () => s.set_string('monitor-mode', 'all'));
            radio(t('Primary screen only'), mode === 'primary', () => s.set_string('monitor-mode', 'primary'));
            const list = listMonitors();
            const chosen = s.get_strv('monitors').filter(c => list.some(m => m.connector === c));
            list.forEach((m, i) => {
                const on = mode === 'selected' && chosen.includes(m.connector);
                const item = menu.addAction(`${t('Screen')} ${i + 1}: ${m.name} (${m.connector})`, () => {
                    // First pick starts a new selection, further picks toggle.
                    let next = mode === 'selected' ? chosen.slice() : [];
                    next = on ? next.filter(c => c !== m.connector) : [...next, m.connector];
                    if (!next.length)
                        return;
                    s.set_strv('monitors', next);
                    s.set_string('monitor-mode', 'selected');
                });
                item.setOrnament(on ? PopupMenu.Ornament.CHECK : PopupMenu.Ornament.NONE);
            });

            menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem(t('Colour')));
            const theme = s.get_string('theme');
            radio(t('Hacker green'), theme === 'matrix', () => s.set_string('theme', 'matrix'));
            radio(t('Ice blue'), theme === 'ice', () => s.set_string('theme', 'ice'));
            radio(t('Graphite'), theme === 'graphite', () => s.set_string('theme', 'graphite'));
            radio(t('Pick a colour…'), theme === 'custom', () => {
                // The settings window sees the flag and opens the colour dialog.
                s.set_boolean('pick-color', true);
                this._openPrefs();
            });

            menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem());
            menu.addAction(t('HoloDock settings…'), () => this._openPrefs());
        });
    }

    _openTrashMenu(item) {
        this._popup(item.actor, menu => {
            menu.addAction(t('Open'), () => openTrash());
            menu.addAction(t('Empty trash…'), () => emptyTrash());
        });
    }

    // ----------------------------------------------------------- drag and drop

    beginDrag() {
        this._dragging = true;
        this._setHovered(null);
        this._wake();
    }

    endDrag() {
        this._dragging = false;
        this._dropMark.hide();
        this._wake();
    }

    _dropIndex(x) {
        const favs = this._slots.slice(0, this._favCount);
        const local = x - this._originX;
        const i = favs.findIndex(s => local < s.cx + s.cw / 2);
        return i < 0 ? favs.length : i;
    }

    // The marker belongs to whichever dock is under the pointer.
    handleDragOver(source, _actor, x, y) {
        if (!source.app || y < this._top || !global.settings.is_writable('favorite-apps')) {
            this._dropMark.hide();
            return DND.DragMotionResult.CONTINUE;
        }
        const i = this._dropIndex(x);
        const edge = i < this._favCount
            ? this._slots[i].cx
            : this._favCount ? this._slots[i - 1].cx + this._slots[i - 1].cw : this._slots[0].cx;
        this._dropMark.set_x(Math.round(this._originX + edge - 1.5 * this._scale));
        this._dropMark.show();
        this._watchDrag();
        return DND.DragMotionResult.MOVE_DROP;
    }

    _watchDrag() {
        if (this._dragMonitor)
            return;
        const stop = () => {
            this._dropMark.hide();
            DND.removeDragMonitor(this._dragMonitor);
            this._dragMonitor = null;
        };
        this._dragMonitor = {
            dragMotion: event => {
                if (!this.actor.contains(event.targetActor))
                    stop();
                return DND.DragMotionResult.CONTINUE;
            },
            dragDrop: () => {
                stop();
                return DND.DragDropResult.CONTINUE;
            },
        };
        DND.addDragMonitor(this._dragMonitor);
    }

    acceptDrop(source, _actor, x) {
        this._dropMark.hide();
        const id = source.app?.get_id();
        if (!id || source.app.is_window_backed())
            return false;
        const favorites = AppFavorites.getAppFavorites();
        let index = this._dropIndex(x);
        const from = favorites.getFavorites().findIndex(a => a.get_id() === id);
        if (from >= 0) {
            if (index > from)
                index--;
            if (index !== from)
                favorites.moveFavoriteToPos(id, index);
        } else {
            favorites.addFavoriteAtPos(id, index);
        }
        return true;
    }

    // ---------------------------------------------------------------- teardown

    destroy() {
        this._destroyed = true;
        this._timeline.stop();
        this._arc.destroy();
        if (this._dragMonitor)
            DND.removeDragMonitor(this._dragMonitor);
        this._dragMonitor = null;
        this._menu?.destroy();
        this._items.forEach(item => item.destroy());
        this._items.clear();
        this._slots = [];
        this._strut.destroy();
        this.actor.destroy();
    }
}

function toggleAppGrid() {
    const {overview} = Main;
    if (overview.visible && overview.dash.showAppsButton.checked)
        overview.hide();
    else if (overview.visible)
        overview.dash.showAppsButton.checked = true;
    else
        overview.showApps();
}

function openTrash() {
    const context = global.create_app_launch_context(0, -1);
    Gio.AppInfo.launch_default_for_uri_async('trash:///', context, null, (_s, res) => {
        try {
            Gio.AppInfo.launch_default_for_uri_finish(res);
        } catch (e) {
            Main.notifyError(t('Could not open the trash'), e.message);
        }
    });
    Main.overview.hide();
}

function emptyTrash() {
    // Files asks for confirmation itself.
    Gio.DBus.session.call('org.gnome.Nautilus', '/org/gnome/Nautilus/FileOperations2',
        'org.gnome.Nautilus.FileOperations2', 'EmptyTrash',
        new GLib.Variant('(ba{sv})', [true, {}]), null, Gio.DBusCallFlags.NONE, -1, null,
        (bus, res) => {
            try {
                bus.call_finish(res);
            } catch (e) {
                Main.notifyError(t('Could not empty the trash'), e.message);
            }
        });
}
