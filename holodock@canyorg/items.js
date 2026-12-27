import Clutter from 'gi://Clutter';
import Cogl from 'gi://Cogl';
import Gio from 'gi://Gio';
import Graphene from 'gi://Graphene';
import Shell from 'gi://Shell';
import St from 'gi://St';

import {AppMenu} from 'resource:///org/gnome/shell/ui/appMenu.js';
import * as DND from 'resource:///org/gnome/shell/ui/dnd.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';

import {css} from './theme.js';

const Mask = {
    PRIMARY: St.ButtonMask.PRIMARY ?? St.ButtonMask.ONE,
    MIDDLE: St.ButtonMask.MIDDLE ?? St.ButtonMask.TWO,
    SECONDARY: St.ButtonMask.SECONDARY ?? St.ButtonMask.THREE,
};
const center = () => new Graphene.Point({x: 0.5, y: 0.5});

/** One cell of the dock: icon layers, glow, and what happens on click. */
class Item {
    constructor({palette, iconStyle, scale, label}) {
        this._palette = palette;
        this._iconStyle = iconStyle;
        this._scale = scale;
        this.label = label;
        this._hovered = false;
        this._wave = 0;
        this._size = '';

        this.actor = new St.Button({
            style_class: 'holodock-item',
            reactive: true,
            can_focus: true,
            track_hover: true,
            button_mask: Mask.PRIMARY | Mask.MIDDLE | Mask.SECONDARY,
            accessible_name: label,
            pivot_point: new Graphene.Point({x: 0.5, y: 1}),
        });
        this.actor._delegate = this;
        this.actor.connect('clicked', (_a, button) => this._clicked(button));

        this._body = new St.Widget({reactive: false, layout_manager: new Clutter.FixedLayout()});
        this.actor.set_child(this._body);

        this._glow = new St.Widget({reactive: false, opacity: 0});
        this._body.add_child(this._glow);
        this._ring = new St.Widget({reactive: false, opacity: 0, pivot_point: center()});
        this._body.add_child(this._ring);
        this._holder = new St.Widget({reactive: false, layout_manager: new Clutter.FixedLayout(),
            pivot_point: center()});
        this._body.add_child(this._holder);
    }

    setSize(icon, cell, panelH, top, zoom) {
        const S = this._scale;
        const key = `${icon}/${cell}/${panelH}/${top}/${zoom}`;
        if (key === this._size)
            return;
        this._size = key;
        this._icon = icon;
        this._zoom = zoom;
        this._cell = cell;
        this._bodyH = panelH - 4 * S;
        this.actor.set_size(cell, this._bodyH);
        this.actor.set_y(top + 2 * S);
        this._body.set_size(cell, this._bodyH);
        const px = icon * S;
        this._inset = (cell - px) / 2;
        this._holder.set_size(px, px);
        this._holder.set_position(this._inset, (this._bodyH - px) / 2 - S);
        this._glow.set_size(cell - 4 * S, this._bodyH - 4 * S);
        this._glow.set_position(2 * S, 2 * S);
        const {accent, bright} = this._palette;
        this._glow.style = `border-radius: 4px; background-gradient-direction: vertical;
            background-gradient-start: ${css(accent, 0.02)}; background-gradient-end: ${css(accent, 0.38)};`;
        this._ring.set_size(px, px);
        this._ring.set_position(this._holder.x, this._holder.y);
        this._ring.style = `border: 2px solid ${css(bright, 0.9)}; border-radius: 999px;
            box-shadow: 0 0 14px 2px ${css(accent, 0.7)};`;
        this._buildIcon();
    }

    /** Tinted layer below, coloured layer above; cross-fading needs no shader work. */
    _buildIcon() {
        this._holder.destroy_all_children();
        this._big = null;
        this._wave = 0;
        this._tinted = this._texture(this._icon);
        const [r, g, b] = this._palette.accent;
        this._tinted.add_effect(new Clutter.ColorizeEffect({
            tint: new Cogl.Color({
                red: Math.round(r + (255 - r) * 0.35),
                green: Math.round(g + (255 - g) * 0.35),
                blue: Math.round(b + (255 - b) * 0.35),
                alpha: 255,
            }),
        }));
        const boost = new Clutter.BrightnessContrastEffect();
        boost.set_brightness(0.12);
        this._tinted.add_effect(boost);
        this._holder.add_child(this._tinted);
        this._color = this._texture(this._icon);
        this._holder.add_child(this._color);
        this._syncColor(false);
    }

    /** Colour while at rest. Near the pointer, place() blends colour in on top of this. */
    _wantsColor() {
        return this._iconStyle === 'color' ||
            this._iconStyle === 'smart' && this._running ||
            this._hovered && this._zoom <= 1;
    }

    _syncColor(animate = true) {
        const on = this._wantsColor();
        if (on === this._colorOn && animate)
            return;
        this._colorOn = on;
        this._color.remove_all_transitions();
        if (this._wave > 0)
            return;
        this._tinted.show();
        const done = () => {
            this._tinted.visible = !this._colorOn;
        };
        if (animate) {
            this._color.ease({opacity: on ? 255 : 0, duration: 180,
                mode: Clutter.AnimationMode.EASE_OUT_QUAD, onComplete: done});
        } else {
            this._color.opacity = on ? 255 : 0;
            done();
        }
    }

    place(x, scale) {
        this.actor.set_x(x);
        this.actor.set_scale(scale, scale);

        const wave = this._zoom > 1 ? Math.min(1, (scale - 1) / (this._zoom - 1) * 2.2) : 0;
        if (wave === 0 && this._wave === 0)
            return;
        this._wave = wave;
        const opacity = this._colorOn ? 255 : Math.round(wave * 255);
        this._color.remove_all_transitions();
        this._color.opacity = opacity;
        this._tinted.visible = opacity < 255;

        // Swap in a high resolution icon while magnified so it stays sharp.
        const big = scale > 1.04 && opacity === 255;
        if (big && !this._big) {
            const S = this._scale;
            this._big = new St.Widget({reactive: false, layout_manager: new Clutter.FixedLayout(),
                width: this._icon * S, height: this._icon * S});
            const icon = this._texture(Math.round(this._icon * this._zoom));
            icon.set_scale(1 / this._zoom, 1 / this._zoom);
            this._big.add_child(icon);
            this._holder.add_child(this._big);
        }
        if (this._big)
            this._big.visible = big;
        this._color.visible = !big;
    }

    setHovered(on) {
        this._hovered = on;
        this._syncColor();
        this._syncGlow();
    }

    _syncGlow() {
        const target = this._focused ? 255 : this._hovered ? 150 : 0;
        this._glow.ease({opacity: target, duration: 180, mode: Clutter.AnimationMode.EASE_OUT_QUAD});
    }

    materialize(delay) {
        this._body.opacity = 0;
        this._body.translation_y = 14 * this._scale;
        this._body.ease({opacity: 255, translation_y: 0, delay, duration: 320,
            mode: Clutter.AnimationMode.EASE_OUT_CUBIC});
    }

    hop(times = 1) {
        this._holder.remove_all_transitions();
        this._holder.translation_y = 0;
        this._holder.ease({
            translation_y: -10 * this._scale,
            duration: 150,
            mode: Clutter.AnimationMode.EASE_OUT_QUAD,
            onComplete: () => this._holder.ease({
                translation_y: 0,
                duration: 380,
                mode: Clutter.AnimationMode.EASE_OUT_BOUNCE,
                onComplete: () => times > 1 && this.hop(times - 1),
            }),
        });
        this.ping();
    }

    ping() {
        this._ring.remove_all_transitions();
        this._ring.set({scale_x: 0.6, scale_y: 0.6, opacity: 220});
        this._ring.ease({scale_x: 1.7, scale_y: 1.7, opacity: 0, duration: 520,
            mode: Clutter.AnimationMode.EASE_OUT_QUAD});
    }

    sync() {}

    destroy() {
        this.actor.destroy();
    }
}

/** Trash, app grid. */
export class ActionItem extends Item {
    constructor(params) {
        super(params);
        this._iconName = params.iconName;
        this._symbolic = params.symbolic ?? false;
        this._onClick = params.onClick;
        this._onMenu = params.onMenu;
    }

    _texture(size) {
        return new St.Icon({
            gicon: new Gio.ThemedIcon({name: this._iconName}),
            icon_size: size,
            style: this._symbolic ? `color: ${css(this._palette.bright)};` : null,
        });
    }

    _wantsColor() {
        return this._symbolic || super._wantsColor();
    }

    setIconName(name) {
        if (name === this._iconName)
            return;
        this._iconName = name;
        this._buildIcon();
    }

    _clicked(button) {
        if (button === Clutter.BUTTON_SECONDARY) {
            this._onMenu(this);
        } else {
            this.ping();
            this._onClick();
        }
    }
}

export class AppItem extends Item {
    constructor(params) {
        super({...params, label: params.app.get_name()});
        this.app = params.app;
        this._dock = params.dock;
        this._running = false;
        this._focused = false;

        this._marks = new St.BoxLayout({reactive: false, style: 'spacing: 3px;'});
        this._body.add_child(this._marks);

        this.app.connectObject('windows-changed', () => this.sync(), this.actor);
        this.actor.connect('scroll-event', (_a, event) => {
            const dir = event.get_scroll_direction();
            if (dir === Clutter.ScrollDirection.UP)
                this._cycle(-1);
            else if (dir === Clutter.ScrollDirection.DOWN)
                this._cycle(1);
            return Clutter.EVENT_STOP;
        });

        this._draggable = DND.makeDraggable(this.actor, {timeoutThreshold: 200});
        this._draggable.connect('drag-begin', () => this._dock.beginDrag());
        this._draggable.connect('drag-end', () => this._dock.endDrag());
        this._draggable.connect('drag-cancelled', () => this._dock.endDrag());
    }

    getDragActor() {
        return this.app.create_icon_texture(this._icon);
    }

    getDragActorSource() {
        return this._holder;
    }

    _texture(size) {
        return this.app.create_icon_texture(size);
    }

    _windows() {
        return this.app.get_windows().filter(w => !w.skip_taskbar);
    }

    sync() {
        const S = this._scale;
        const count = this._windows().length;
        this._running = this.app.state !== Shell.AppState.STOPPED;
        const focused = Shell.WindowTracker.get_default().focus_app === this.app;
        const marks = this._running ? Math.min(4, Math.max(1, count)) : 0;
        const key = `${marks}/${focused}/${this._size}`;
        this._focused = focused;
        this._syncColor();
        this._syncGlow();
        if (key === this._marksKey)
            return;
        this._marksKey = key;
        this._marks.destroy_all_children();
        const {accent, bright} = this._palette;
        const w = (focused ? 22 : 6) * (marks > 1 && focused ? 0.55 : 1);
        for (let i = 0; i < marks; i++) {
            this._marks.add_child(new St.Widget({
                width: Math.round(w * S),
                height: 3 * S,
                style: `border-radius: 1px; background-color: ${css(focused ? bright : accent)};
                        box-shadow: 0 0 8px 1px ${css(accent, focused ? 0.95 : 0.6)};`,
            }));
        }
        const total = marks * Math.round(w * S) + (marks - 1) * 3 * S;
        this._marks.set_position(Math.round((this._cell - total) / 2), this._bodyH - 5 * S);
    }

    _clicked(button) {
        if (button === Clutter.BUTTON_SECONDARY) {
            this._openMenu();
            return;
        }
        const event = Clutter.get_current_event();
        const ctrl = event && (event.get_state() & Clutter.ModifierType.CONTROL_MASK) !== 0;
        const windows = this._windows();

        if (this.app.state === Shell.AppState.STOPPED) {
            this.hop();
            this.app.activate();
        } else if ((button === Clutter.BUTTON_MIDDLE || ctrl) && this.app.can_open_new_window()) {
            this.hop();
            this.app.open_new_window(-1);
        } else if (this._focused && !Main.overview.visible && windows.length === 1) {
            windows[0].minimize();
        } else if (this._focused && !Main.overview.visible && windows.length > 1) {
            this._cycle(1);
        } else {
            this.app.activate();
        }
        Main.overview.hide();
    }

    /** Step through this app's windows in a fixed order. */
    _cycle(step) {
        const windows = this._windows().sort((a, b) => a.get_stable_sequence() - b.get_stable_sequence());
        if (!windows.length)
            return;
        const at = windows.indexOf(global.display.focus_window);
        const next = at < 0 ? 0 : (at + step + windows.length) % windows.length;
        if (next !== at)
            Main.activateWindow(windows[next]);
    }

    _openMenu() {
        if (!this._menu) {
            this._menu = new AppMenu(this.actor, St.Side.BOTTOM, {
                favoritesSection: true,
                showSingleWindows: true,
            });
            this._menu.setApp(this.app);
            Main.uiGroup.add_child(this._menu.actor);
            this._menuManager = new PopupMenu.PopupMenuManager(this.actor);
            this._menuManager.addMenu(this._menu);
            this._dock.trackMenu(this._menu);
        }
        this._menu.open();
    }

    destroy() {
        this.app.disconnectObject(this.actor);
        this._menu?.destroy();
        this._menu = null;
        super.destroy();
    }
}
