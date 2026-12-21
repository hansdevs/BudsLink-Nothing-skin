'use strict';
import GObject from 'gi://GObject';
import Gtk from 'gi://Gtk';

import {removeChildren, toggleClass} from './util.js';

const BATTERY_SLOTS = [1, 2, 3];
const LOW_BATTERY = 20;

export const BatteryStrip = GObject.registerClass({
    GTypeName: 'NothingSkin_BatteryStrip',
}, class BatteryStrip extends Gtk.Box {
    _init(dataHandler) {
        super._init({
            spacing: 28,
            halign: Gtk.Align.CENTER,
        });

        this._dataHandler = dataHandler;
        this._cells = [];
        this._build();

        this._propsId = dataHandler.connect('properties-changed', () => this._sync());
        this._configId = dataHandler.connect('configuration-changed', () => this._build());
    }

    _build() {
        removeChildren(this);

        const config = this._dataHandler.getConfig();
        const slots = BATTERY_SLOTS.filter(slot => config[`battery${slot}Icon`]);
        const showIcons = slots.length > 1;

        this._cells = slots.map(slot => this._buildCell(slot, config, showIcons));
        this._sync();
    }

    _buildCell(slot, config, showIcon) {
        const box = new Gtk.Box({
            orientation: Gtk.Orientation.VERTICAL,
            spacing: 7,
            halign: Gtk.Align.CENTER,
        });

        if (showIcon) {
            box.append(new Gtk.Image({
                icon_name: `bbm-${config[`battery${slot}Icon`]}-symbolic`,
                pixel_size: 16,
                halign: Gtk.Align.CENTER,
                css_classes: ['nx-dim'],
            }));
        }

        const bar = new Gtk.ProgressBar({
            halign: Gtk.Align.CENTER,
            css_classes: ['nx-batt'],
        });
        const chargingIcon = new Gtk.Image({
            icon_name: 'nx-bolt-symbolic',
            pixel_size: 11,
            visible: false,
        });
        const percent = new Gtk.Label({css_classes: ['nx-pct']});

        const line = new Gtk.Box({spacing: 3, halign: Gtk.Align.CENTER});
        line.append(chargingIcon);
        line.append(percent);

        box.append(bar);
        box.append(line);
        this.append(box);

        return {slot, box, bar, chargingIcon, percent};
    }

    _sync() {
        const props = this._dataHandler.getProps();
        const config = this._dataHandler.getConfig();

        for (const cell of this._cells) {
            const level = props[`battery${cell.slot}Level`] ?? 0;
            const status = props[`battery${cell.slot}Status`];
            const present = level > 0 && status !== 'disconnected';
            const charging = present && status === 'charging';

            cell.box.visible = present || !!config[`battery${cell.slot}ShowOnDisconnect`];
            cell.box.tooltip_text = charging ? `${level}%, charging` : null;
            cell.bar.fraction = present ? Math.min(level, 100) / 100 : 0;
            cell.percent.label = present ? `${level}%` : '—';
            cell.chargingIcon.visible = charging;

            toggleClass(cell.bar, 'nx-low', present && !charging && level <= LOW_BATTERY);
            toggleClass(cell.bar, 'nx-absent', !present);
            toggleClass(cell.percent, 'nx-faint', !present);
        }
    }

    destroy() {
        this._dataHandler?.disconnect(this._propsId);
        this._dataHandler?.disconnect(this._configId);
        this._dataHandler = null;
    }
});
