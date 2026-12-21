'use strict';
import GObject from 'gi://GObject';
import Gtk from 'gi://Gtk';
import Pango from 'gi://Pango';

import {removeChildren, toggleClass} from './util.js';

const BUTTON_SLOTS = [1, 2, 3, 4];

export const ModeSelector = GObject.registerClass({
    GTypeName: 'NothingSkin_ModeSelector',
}, class ModeSelector extends Gtk.Box {
    _init(dataHandler, {secondSet = false, reversed = false} = {}) {
        super._init({
            orientation: Gtk.Orientation.VERTICAL,
            spacing: 16,
        });

        this._dataHandler = dataHandler;
        this._prefix = secondSet ? 'toggle2' : 'toggle1';
        this._showsLevel = !secondSet;
        this._reversed = reversed;
        this._modes = [];
        this._syncing = false;

        this._title = new Gtk.Label({xalign: 0, css_classes: ['nx-card-title']});
        this._status = new Gtk.Label({
            xalign: 0,
            ellipsize: Pango.EllipsizeMode.END,
            css_classes: ['nx-card-sub'],
        });

        const header = new Gtk.Box({orientation: Gtk.Orientation.VERTICAL, spacing: 2});
        header.append(this._title);
        header.append(this._status);
        this.append(header);

        this._row = new Gtk.Box({homogeneous: true});
        this.append(this._row);

        this._build();

        this._propsId = dataHandler.connect('properties-changed', () => this._sync());
        this._configId = dataHandler.connect('configuration-changed', () => this._build());
    }

    _configuredModes(config) {
        const modes = BUTTON_SLOTS
            .map(index => ({
                index,
                icon: config[`${this._prefix}Button${index}Icon`],
                name: config[`${this._prefix}Button${index}Name`] ?? '',
            }))
            .filter(mode => mode.icon);

        return this._reversed ? modes.reverse() : modes;
    }

    _build() {
        removeChildren(this._row);

        const config = this._dataHandler.getConfig();

        this._title.label = config[`${this._prefix}Title`] ?? '';
        this._title.visible = this._title.label !== '';

        let group = null;
        this._modes = this._configuredModes(config).map(mode => {
            const widgets = this._buildMode(mode, group);
            group ??= widgets.button;
            return widgets;
        });

        this._sync();
    }

    _buildMode(mode, group) {
        const button = new Gtk.ToggleButton({
            halign: Gtk.Align.CENTER,
            tooltip_text: mode.name,
            css_classes: ['nx-mode'],
            child: new Gtk.Image({
                icon_name: mode.icon.replace(/\.svg$/, ''),
                pixel_size: 22,
            }),
        });

        if (group)
            button.set_group(group);

        const label = new Gtk.Label({
            label: mode.name,
            justify: Gtk.Justification.CENTER,
            wrap: true,
            wrap_mode: Pango.WrapMode.WORD_CHAR,
            lines: 2,
            ellipsize: Pango.EllipsizeMode.END,
            max_width_chars: 13,
            css_classes: ['nx-mode-label'],
        });

        const cell = new Gtk.Box({orientation: Gtk.Orientation.VERTICAL, spacing: 9});
        cell.append(button);
        cell.append(label);
        this._row.append(cell);

        button.connect('toggled', () => this._onToggled(button, mode.index));

        return {index: mode.index, button, label};
    }

    _onToggled(button, index) {
        if (this._syncing || !button.active)
            return;

        const stateProp = `${this._prefix}State`;
        if (this._dataHandler.getProps()[stateProp] !== index)
            this._dataHandler.emitUIAction(stateProp, index);
    }

    _activeLevelName(props, config) {
        const box = props.optionsBoxVisible;
        if (!this._showsLevel || !config[`optionsBox${box}`]?.includes('radio-button'))
            return null;

        return config[`box${box}RadioButton`]?.[props[`box${box}RadioButtonState`] - 1] ?? null;
    }

    _statusText(props, config) {
        const active = props[`${this._prefix}State`];
        if (!active)
            return '';

        const modeName = config[`${this._prefix}Button${active}Name`] ?? '';
        const levelName = this._activeLevelName(props, config);

        return levelName ? `${modeName} · ${levelName}` : modeName;
    }

    _sync() {
        const props = this._dataHandler.getProps();
        const config = this._dataHandler.getConfig();
        const active = props[`${this._prefix}State`];

        this._syncing = true;
        for (const {index, button, label} of this._modes) {
            button.active = index === active;
            toggleClass(label, 'nx-current', index === active);
        }
        this._syncing = false;

        this._status.label = this._statusText(props, config);
        this._status.visible = this._status.label !== '';
    }

    destroy() {
        this._dataHandler?.disconnect(this._propsId);
        this._dataHandler?.disconnect(this._configId);
        this._dataHandler = null;
    }
});
