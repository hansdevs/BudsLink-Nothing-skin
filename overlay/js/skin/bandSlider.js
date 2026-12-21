'use strict';
import Gdk from 'gi://Gdk';
import GObject from 'gi://GObject';
import Gtk from 'gi://Gtk';

export const BAND_SLIDER_HEIGHT = 214;
export const BAND_SLIDER_END_INSET = 21;

const WIDTH = 42;
const KNOB_RADIUS = 11;
const OUTLINE_WIDTH = 1.2;

function asDouble(number) {
    const value = new GObject.Value();
    value.init(GObject.TYPE_DOUBLE);
    value.set_double(number);
    return value;
}

export const BandSlider = GObject.registerClass({
    GTypeName: 'NothingSkin_BandSlider',
    Properties: {
        'value': GObject.ParamSpec.int(
            'value', '', '', GObject.ParamFlags.READWRITE, -100, 100, 0),
    },
    Signals: {
        'user-changed': {},
    },
}, class BandSlider extends Gtk.DrawingArea {
    _init({range = 6, value = 0, label = ''} = {}) {
        super._init({
            content_width: WIDTH,
            content_height: BAND_SLIDER_HEIGHT,
            focusable: true,
            halign: Gtk.Align.CENTER,
            tooltip_text: label,
            accessible_role: Gtk.AccessibleRole.SLIDER,
        });

        this._range = range;
        this._value = this._clamp(value);
        this._dragStartY = 0;

        this.set_draw_func(this._draw.bind(this));
        this.set_cursor(Gdk.Cursor.new_from_name('pointer', null));
        this.connect('notify::has-focus', () => this.queue_draw());

        this._addDragControl();
        this._addScrollControl();
        this._addKeyControl();
        this._reportToAssistiveTech();
    }

    get value() {
        return this._value;
    }

    set value(value) {
        const next = this._clamp(value);
        if (next === this._value)
            return;

        this._value = next;
        this.notify('value');
        this._reportToAssistiveTech();
        this.queue_draw();
    }

    _clamp(value) {
        return Math.max(-this._range, Math.min(this._range, Math.round(value)));
    }

    _addDragControl() {
        const drag = new Gtk.GestureDrag();
        drag.connect('drag-begin', (_gesture, _x, y) => {
            this.grab_focus();
            this._dragStartY = y;
            this._setByUser(this._valueAt(y));
        });
        drag.connect('drag-update', (_gesture, _offsetX, offsetY) => {
            this._setByUser(this._valueAt(this._dragStartY + offsetY));
        });
        this.add_controller(drag);
    }

    _addScrollControl() {
        const scroll = new Gtk.EventControllerScroll({
            flags: Gtk.EventControllerScrollFlags.VERTICAL | Gtk.EventControllerScrollFlags.DISCRETE,
        });
        scroll.connect('scroll', (_controller, _dx, dy) => {
            this._setByUser(this._value - Math.sign(dy));
            return true;
        });
        this.add_controller(scroll);
    }

    _addKeyControl() {
        const targetByKey = new Map([
            [Gdk.KEY_Up, () => this._value + 1],
            [Gdk.KEY_plus, () => this._value + 1],
            [Gdk.KEY_KP_Add, () => this._value + 1],
            [Gdk.KEY_Down, () => this._value - 1],
            [Gdk.KEY_minus, () => this._value - 1],
            [Gdk.KEY_KP_Subtract, () => this._value - 1],
            [Gdk.KEY_Home, () => this._range],
            [Gdk.KEY_End, () => -this._range],
        ]);

        const keys = new Gtk.EventControllerKey();
        keys.connect('key-pressed', (_controller, keyval) => {
            const target = targetByKey.get(keyval);
            if (!target)
                return false;

            this._setByUser(target());
            return true;
        });
        this.add_controller(keys);
    }

    _reportToAssistiveTech() {
        this.update_property(
            [
                Gtk.AccessibleProperty.VALUE_MIN,
                Gtk.AccessibleProperty.VALUE_MAX,
                Gtk.AccessibleProperty.VALUE_NOW,
            ],
            [asDouble(-this._range), asDouble(this._range), asDouble(this._value)]);
    }

    _setByUser(value) {
        const before = this._value;
        this.value = value;

        if (this._value !== before)
            this.emit('user-changed');
    }

    _travel(height) {
        return height - 2 * BAND_SLIDER_END_INSET;
    }

    _valueAt(y) {
        const shareFromTop = (y - BAND_SLIDER_END_INSET) / this._travel(this.get_height());
        return this._range - shareFromTop * 2 * this._range;
    }

    _yOf(value, height) {
        const shareFromTop = (this._range - value) / (2 * this._range);
        return BAND_SLIDER_END_INSET + shareFromTop * this._travel(height);
    }

    _draw(_area, cr, width, height) {
        const color = this.get_color();
        const centerX = width / 2;
        const setInk = alpha => cr.setSourceRGBA(color.red, color.green, color.blue, alpha);

        this._drawCapsule(cr, setInk, centerX, width / 2 - 1, height);
        this._drawStops(cr, setInk, centerX, height);

        setInk(1);
        cr.arc(centerX, this._yOf(this._value, height), KNOB_RADIUS, 0, 2 * Math.PI);
        cr.fill();

        cr.$dispose();
    }

    _drawCapsule(cr, setInk, centerX, radius, height) {
        setInk(this.has_focus ? 0.7 : 0.28);
        cr.setLineWidth(OUTLINE_WIDTH);
        cr.newSubPath();
        cr.arc(centerX, radius + 1, radius, Math.PI, 0);
        cr.arc(centerX, height - radius - 1, radius, 0, Math.PI);
        cr.closePath();
        cr.stroke();
    }

    _drawStops(cr, setInk, centerX, height) {
        for (let stop = -this._range; stop <= this._range; stop++) {
            if (stop === this._value)
                continue;

            const isLandmark = stop === 0 || Math.abs(stop) === this._range;
            setInk(isLandmark ? 0.5 : 0.22);
            cr.arc(centerX, this._yOf(stop, height), isLandmark ? 2.2 : 1.7, 0, 2 * Math.PI);
            cr.fill();
        }
    }
});
