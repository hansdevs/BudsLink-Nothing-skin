'use strict';
import GObject from 'gi://GObject';
import Gtk from 'gi://Gtk';
import Pango from 'gi://Pango';

import {SliderBin} from '../lib/widgets/sliderBin.js';

const OPTION_BOXES = [1, 2, 3, 4];

const LevelBars = GObject.registerClass({
    GTypeName: 'NothingSkin_LevelBars',
}, class LevelBars extends Gtk.Box {
    _init(dataHandler, box, showTitle) {
        super._init({
            orientation: Gtk.Orientation.VERTICAL,
            spacing: 4,
        });

        this._dataHandler = dataHandler;
        this._stateProp = `box${box}RadioButtonState`;
        this._syncing = false;

        const config = dataHandler.getConfig();
        const title = config[`box${box}RadioTitle`];

        if (showTitle && title)
            this.append(new Gtk.Label({label: title, xalign: 0, css_classes: ['nx-option-title']}));

        const row = new Gtk.Box({homogeneous: true, spacing: 5});
        this.append(row);

        let group = null;
        this._levels = (config[`box${box}RadioButton`] ?? []).map((name, position) => {
            const button = this._buildLevel(name, position + 1, group);
            group ??= button;
            row.append(button);
            return {index: position + 1, button};
        });

        this._sync();
        this._propsId = dataHandler.connect('properties-changed', () => this._sync());
    }

    _buildLevel(name, index, group) {
        const content = new Gtk.Box({orientation: Gtk.Orientation.VERTICAL, spacing: 9});
        content.append(new Gtk.Box({hexpand: true, css_classes: ['nx-seg-bar']}));
        content.append(new Gtk.Label({label: name, ellipsize: Pango.EllipsizeMode.END}));

        const button = new Gtk.ToggleButton({
            child: content,
            tooltip_text: name,
            css_classes: ['nx-seg'],
        });

        if (group)
            button.set_group(group);

        button.connect('toggled', () => {
            if (this._syncing || !button.active)
                return;

            if (this._dataHandler.getProps()[this._stateProp] !== index)
                this._dataHandler.emitUIAction(this._stateProp, index);
        });

        return button;
    }

    _sync() {
        const active = this._dataHandler.getProps()[this._stateProp];

        this._syncing = true;
        for (const {index, button} of this._levels)
            button.active = index === active;
        this._syncing = false;
    }

    destroy() {
        this._dataHandler?.disconnect(this._propsId);
        this._dataHandler = null;
    }
});

const SwitchRows = GObject.registerClass({
    GTypeName: 'NothingSkin_SwitchRows',
}, class SwitchRows extends Gtk.Box {
    _init(dataHandler, box) {
        super._init({
            orientation: Gtk.Orientation.VERTICAL,
            spacing: 2,
        });

        this._dataHandler = dataHandler;
        this._syncing = false;

        const names = dataHandler.getConfig()[`box${box}CheckButton`] ?? [];
        this._switches = names.map((name, position) =>
            this._buildRow(name, `box${box}CheckButton${position + 1}State`));

        this._sync();
        this._propsId = dataHandler.connect('properties-changed', () => this._sync());
    }

    _buildRow(name, stateProp) {
        const toggle = new Gtk.Switch({valign: Gtk.Align.CENTER});
        toggle.connect('notify::active', () => {
            if (!this._syncing)
                this._dataHandler.emitUIAction(stateProp, toggle.active ? 1 : 0);
        });

        const row = new Gtk.Box({spacing: 12, css_classes: ['nx-option-row']});
        row.append(new Gtk.Label({label: name, xalign: 0, hexpand: true, wrap: true}));
        row.append(toggle);
        this.append(row);

        return {stateProp, toggle};
    }

    _sync() {
        const props = this._dataHandler.getProps();

        this._syncing = true;
        for (const {stateProp, toggle} of this._switches)
            toggle.active = props[stateProp] > 0;
        this._syncing = false;
    }

    destroy() {
        this._dataHandler?.disconnect(this._propsId);
        this._dataHandler = null;
    }
});

function buildStockSlider(dataHandler, box) {
    const slider = new SliderBin(dataHandler, box);
    slider.margin_top = 0;

    const title = slider.get_first_child();
    if (title instanceof Gtk.Label) {
        title.halign = Gtk.Align.START;
        title.css_classes = ['nx-option-title'];
    }

    slider._setSliderValue?.(dataHandler.getProps()[`box${box}SliderValue`] ?? 0);
    return slider;
}

export const ModeOptions = GObject.registerClass({
    GTypeName: 'NothingSkin_ModeOptions',
}, class ModeOptions extends Gtk.Box {
    _init(dataHandler, {showLevelTitle = true} = {}) {
        super._init({
            orientation: Gtk.Orientation.VERTICAL,
            visible: false,
        });

        this._dataHandler = dataHandler;
        this._showLevelTitle = showLevelTitle;
        this._pages = new Map();
        this._controls = [];

        const config = dataHandler.getConfig();

        for (const box of OPTION_BOXES) {
            const kinds = config[`optionsBox${box}`];
            if (Array.isArray(kinds) && kinds.length > 0)
                this._addPage(box, kinds);
        }

        this._sync();
        this._propsId = dataHandler.connect('properties-changed', () => this._sync());
    }

    _buildControl(kind, box) {
        switch (kind) {
            case 'radio-button':
                return new LevelBars(this._dataHandler, box, this._showLevelTitle);
            case 'check-button':
                return new SwitchRows(this._dataHandler, box);
            case 'slider':
                return buildStockSlider(this._dataHandler, box);
            default:
                return null;
        }
    }

    _addPage(box, kinds) {
        const page = new Gtk.Box({
            orientation: Gtk.Orientation.VERTICAL,
            spacing: 12,
            visible: false,
        });

        for (const kind of kinds) {
            const control = this._buildControl(kind, box);
            if (control) {
                page.append(control);
                this._controls.push(control);
            }
        }

        this.append(page);
        this._pages.set(box, page);
    }

    _sync() {
        const current = this._dataHandler.getProps().optionsBoxVisible;

        for (const [box, page] of this._pages)
            page.visible = box === current;

        this.visible = this._pages.has(current);
    }

    destroy() {
        this._dataHandler?.disconnect(this._propsId);
        this._dataHandler = null;

        for (const control of this._controls)
            control.destroy?.();

        this._controls = [];
    }
});
