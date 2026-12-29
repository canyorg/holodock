import Clutter from 'gi://Clutter';
import St from 'gi://St';
import cairo from 'cairo';

const LENGTH = 270;      // how much of the edge is lit at once
const REACH = 19;        // how far the arc may jump from the edge
const DURATION = 1500;   // one trip along the dock, in ms
const RESHAPE = 42;      // a new random shape every so many ms

const rand = (a, b) => a + Math.random() * (b - a);

/** A jagged line from (x0,y0) to (x1,y1), by splitting it in halves and nudging the middle. */
function bolt(x0, y0, x1, y1, sway, detail) {
    let points = [[x0, y0], [x1, y1]];
    for (let gap = Math.abs(x1 - x0); gap > detail; gap /= 2) {
        const next = [points[0]];
        for (let i = 1; i < points.length; i++) {
            const [ax, ay] = points[i - 1];
            const [bx, by] = points[i];
            next.push([(ax + bx) / 2 + rand(-0.15, 0.15) * gap, (ay + by) / 2 + rand(-sway, sway)]);
            next.push([bx, by]);
        }
        points = next;
        sway *= 0.58;
    }
    return points;
}

/** An electric current that races along the top edge of the dock. */
export class Arc {
    constructor(palette, scale) {
        this._palette = palette;
        this._scale = scale;
        this._shape = null;
        this._from = 0;
        this._to = 0;

        this.actor = new St.DrawingArea({
            reactive: false,
            visible: false,
            width: LENGTH * scale,
            height: 2 * REACH * scale,
        });
        this.actor.connect('repaint', () => this._draw());
        // Runs only while an arc is on its way, so an idle dock costs nothing.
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
        // Quick start, slight surge in the middle.
        const eased = t + Math.sin(t * Math.PI * 2) * -0.06;
        this.actor.set_x(Math.round(this._from + (this._to - this._from) * eased));
        if (ms >= this._reshapeAt) {
            this._reshapeAt = ms + RESHAPE;
            this._reshape(t);
        }
    }

    _reshape(t) {
        const S = this._scale;
        const w = LENGTH * S;
        const mid = REACH * S;
        const head = w - 12 * S;
        const main = bolt(0, mid, head, mid, 10 * S, 7 * S);
        const second = bolt(w * 0.25, mid, head, mid, 13 * S, 9 * S);
        const forks = [];
        for (let i = 0; i < 3; i++) {
            const [x, y] = main[Math.floor(rand(0.45, 0.95) * (main.length - 1))];
            const up = Math.random() < 0.6 ? -1 : 1;
            forks.push(bolt(x, y, Math.min(w, x + rand(10, 26) * S),
                mid + up * rand(9, 17) * S, 3 * S, 5 * S));
        }
        const sparks = Array.from({length: 6}, () =>
            [head + rand(-46, 9) * S, mid + rand(-11, 11) * S, rand(0.5, 1.2) * S]);
        // Fade at both ends of the trip, flicker on the way.
        const envelope = Math.min(1, t / 0.08, (1 - t) / 0.1);
        this._shape = {main, second, forks, sparks, head, mid,
            power: Math.max(0, envelope) * rand(0.72, 1)};
        this.actor.queue_repaint();
    }

    _draw() {
        const cr = this.actor.get_context();
        const [w] = this.actor.get_surface_size();
        const S = this._scale;
        const {accent, bright} = this._palette;
        const {main, second, forks, sparks, head, mid, power} = this._shape ?? {};
        if (!main || power <= 0) {
            cr.$dispose();
            return;
        }
        const rgba = (c, a) => [c[0] / 255, c[1] / 255, c[2] / 255, a * power];
        // The tail dies out, the head burns.
        const tail = (c, a) => {
            const g = new cairo.LinearGradient(0, 0, w, 0);
            g.addColorStopRGBA(0, ...rgba(c, 0));
            g.addColorStopRGBA(0.45, ...rgba(c, a * 0.45));
            g.addColorStopRGBA(0.9, ...rgba(c, a));
            g.addColorStopRGBA(1, ...rgba(c, a));
            return g;
        };
        const stroke = (points, width, source) => {
            cr.setSource(source);
            cr.setLineWidth(width * S);
            points.forEach(([x, y], i) => i ? cr.lineTo(x, y) : cr.moveTo(x, y));
            cr.stroke();
        };
        cr.setLineJoin(cairo.LineJoin.ROUND);
        cr.setLineCap(cairo.LineCap.ROUND);

        stroke(main, 10, tail(accent, 0.18));
        stroke(main, 4.5, tail(accent, 0.45));
        stroke(second, 3, tail(accent, 0.22));
        stroke(second, 0.9, tail(accent, 0.9));
        forks.forEach(f => {
            stroke(f, 3, tail(accent, 0.25));
            stroke(f, 0.9, tail(bright, 0.85));
        });
        stroke(main, 2, tail(bright, 1));

        const glow = new cairo.RadialGradient(head, mid, 0, head, mid, 12 * S);
        glow.addColorStopRGBA(0, ...rgba([255, 255, 255], 1));
        glow.addColorStopRGBA(0.18, ...rgba(bright, 0.85));
        glow.addColorStopRGBA(0.5, ...rgba(accent, 0.3));
        glow.addColorStopRGBA(1, ...rgba(accent, 0));
        cr.setSource(glow);
        cr.arc(head, mid, 12 * S, 0, 2 * Math.PI);
        cr.fill();

        cr.setSourceRGBA(...rgba(bright, 0.95));
        for (const [x, y, r] of sparks) {
            cr.arc(x, y, r, 0, 2 * Math.PI);
            cr.fill();
        }
        cr.$dispose();
    }

    destroy() {
        this._timeline.stop();
        this.actor.destroy();
    }
}
