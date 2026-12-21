'use strict';
import GLib from 'gi://GLib';
import GObject from 'gi://GObject';
import Gtk from 'gi://Gtk';
import {gettext as _} from 'gettext';

import {BandSlider, BAND_SLIDER_HEIGHT, BAND_SLIDER_END_INSET} from '../bandSlider.js';

const SETTING = 'eq-custom';
const RANGE_DB = 6;
const WRITE_DELAY_MS = 350;
const RULER_LABEL_INSET = BAND_SLIDER_END_INSET - 8;

function formatDb(value) {
    return `${value > 0 ? '+' : ''}${value} dB`;
}

function rulerLabel(text, margins = {}) {
    return new Gtk.Label({label: text, css_classes: ['nx-band-value'], ...margins});
}

function buildRuler() {
    const ruler = new Gtk.CenterBox({
        orientation: Gtk.Orientation.VERTICAL,
        valign: Gtk.Align.START,
        width_request: 26,
        height_request: BAND_SLIDER_HEIGHT,
    });
    ruler.set_start_widget(rulerLabel(`+${RANGE_DB}`, {margin_top: RULER_LABEL_INSET}));
    ruler.set_center_widget(rulerLabel('0'));
    ruler.set_end_widget(rulerLabel(`−${RANGE_DB}`, {margin_bottom: RULER_LABEL_INSET}));

    return ruler;
}

export const CustomBandsCard = GObject.registerClass({
    GTypeName: 'NothingSkin_CustomBandsCard',
}, class CustomBandsCard extends Gtk.Box {
    _init(store) {
        super._init({
            orientation: Gtk.Orientation.VERTICAL,
            spacing: 14,
            css_classes: ['nx-card'],
        });

        this._store = store;
        this._pendingWriteId = 0;

        this._resetButton = new Gtk.Button({label: _('Reset'), css_classes: ['flat']});
        this._resetButton.connect('clicked', () => this._reset());

        const header = new Gtk.Box({spacing: 12});
        header.append(new Gtk.Label({
            label: _('Custom Equalizer'),
            xalign: 0,
            hexpand: true,
            css_classes: ['nx-card-title'],
        }));
        header.append(this._resetButton);

        const bandColumns = new Gtk.Box({homogeneous: true, hexpand: true});
        this._bands = [_('Bass'), _('Mid'), _('Treble')].map((name, position) => {
            const band = this._buildBand(name, position);
            bandColumns.append(band.column);
            return band;
        });

        const bandsRow = new Gtk.Box({spacing: 4});
        bandsRow.append(buildRuler());
        bandsRow.append(bandColumns);

        this.append(header);
        this.append(bandsRow);
        this._refreshReadouts();
    }

    _savedValues() {
        return this._store.items?.[SETTING] ?? [];
    }

    _buildBand(name, position) {
        const slider = new BandSlider({
            range: RANGE_DB,
            value: this._savedValues()[position] ?? 0,
            label: name,
        });
        slider.connect('user-changed', () => {
            this._refreshReadouts();
            this._scheduleWrite();
        });

        const readout = new Gtk.Label({css_classes: ['nx-band-value']});

        const column = new Gtk.Box({orientation: Gtk.Orientation.VERTICAL, spacing: 8});
        column.append(slider);
        column.append(new Gtk.Label({label: name.toUpperCase(), css_classes: ['nx-caps']}));
        column.append(readout);

        return {slider, readout, column};
    }

    _refreshReadouts() {
        for (const {slider, readout} of this._bands)
            readout.label = formatDb(slider.value);

        this._resetButton.sensitive = this._bands.some(({slider}) => slider.value !== 0);
    }

    _scheduleWrite() {
        this._cancelPendingWrite();
        this._pendingWriteId = GLib.timeout_add(GLib.PRIORITY_DEFAULT, WRITE_DELAY_MS, () => {
            this._pendingWriteId = 0;
            this._write();
            return GLib.SOURCE_REMOVE;
        });
    }

    _cancelPendingWrite() {
        if (this._pendingWriteId)
            GLib.source_remove(this._pendingWriteId);

        this._pendingWriteId = 0;
    }

    _write() {
        const values = this._bands.map(({slider}) => slider.value);
        const saved = this._savedValues();

        if (values.some((value, position) => value !== saved[position]))
            this._store.set(SETTING, values);
    }

    _reset() {
        for (const {slider} of this._bands)
            slider.value = 0;

        this._refreshReadouts();
        this.writeNow();
    }

    writeNow() {
        this._cancelPendingWrite();
        this._write();
    }

    showSavedValues() {
        if (this._pendingWriteId)
            return;

        const saved = this._savedValues();
        this._bands.forEach(({slider}, position) => {
            slider.value = saved[position] ?? 0;
        });
        this._refreshReadouts();
    }
});
