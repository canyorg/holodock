import Clutter from 'gi://Clutter';
import St from 'gi://St';
import cairo from 'cairo';

const LENGTH = 240;      // how much of the edge is lit at once
const REACH = 7;         // room above and below the edge
const SWAY = 3.2;        // how far the current strays from the edge
const DURATION = 2100;   // one trip along the dock, in ms
const RESHAPE = 60;      // a new shape every so many ms

/** A thin electric current that flows along the top edge of the dock. */
export class Arc {
    constructor(palette, scale) {
        this._palette = palette;
        this._scale = scale;
        this._strands = null;
        this._from = 0;
        this._to = 0;

        this.actor = new St.DrawingArea({
            reactive: false,
            visible: false,
            width: LENGTH * scale,
            height: 2 * REACH * scale,
        });
        this.actor.connect('repaint', () => this._draw());
        // Runs only while a current is on its way, so an idle dock costs nothing.
        this._timeline = new Clutter.Timeline({actor: this.actor, duration: DURATION});
        this._timeline.connect('new-frame', () => this._frame());
        this._timeline.connect('stopped', () => this.actor.hide());
    }

    run(from, to, edge) {
        this._timeline.stop();
        this._from = from;
        this._to = to;
        this._reshapeAt = 0;
        this.actor.set_position(Math.round(from), edge - REACH * this._scale);
        this._reshape(0);
        this.actor.show();
        this._timeline.start();
    }

    _frame() {
        const ms = this._timeline.get_elapsed_time();
        const t = ms / DURATION;
        this.actor.set_x(Math.round(this._from + (this._to - this._from) * t));
        if (ms >= this._reshapeAt) {
            this._reshapeAt = ms + RESHAPE;
            this._reshape(t);
        }
    }

    /** Small random zigzag that settles back onto the edge at both ends. */
    _strand(sway) {
        const S = this._scale;
        const w = LENGTH * S;
        const points = [];
        for (let x = 0; x < w; x += (5 + Math.random() * 6) * S) {
            const swell = Math.sin(x / w * Math.PI);
            points.push([x, REACH * S + (Math.random() * 2 - 1) * sway * S * swell]);
        }
        points.push([w, REACH * S]);
        return points;
    }

    _reshape(t) {
        this._strands = [this._strand(SWAY), this._strand(SWAY * 1.3)];
        this._power = Math.max(0, Math.min(1, t / 0.12, (1 - t) / 0.12));
        this.actor.queue_repaint();
    }

    _draw() {
        const cr = this.actor.get_context();
        if (this._strands && this._power > 0) {
            const w = LENGTH * this._scale;
            const {accent, bright} = this._palette;
            // Fades out on both sides, so it has no hard start or end.
            const stroke = (points, width, color, alpha) => {
                const fade = new cairo.LinearGradient(0, 0, w, 0);
                const [r, g, b] = color.map(c => c / 255);
                fade.addColorStopRGBA(0, r, g, b, 0);
                fade.addColorStopRGBA(0.6, r, g, b, alpha * this._power);
                fade.addColorStopRGBA(1, r, g, b, 0);
                cr.setSource(fade);
                cr.setLineWidth(width * this._scale);
                points.forEach(([x, y], i) => i ? cr.lineTo(x, y) : cr.moveTo(x, y));
                cr.stroke();
            };
            cr.setLineJoin(cairo.LineJoin.ROUND);
            const [main, second] = this._strands;
            stroke(main, 4, accent, 0.28);
            stroke(second, 0.8, accent, 0.6);
            stroke(main, 1.2, bright, 0.95);
        }
        cr.$dispose();
    }

    destroy() {
        this._timeline.stop();
        this.actor.destroy();
    }
}
