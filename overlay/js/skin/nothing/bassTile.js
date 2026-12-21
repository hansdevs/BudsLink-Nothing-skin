'use strict';
import GObject from 'gi://GObject';
import Gtk from 'gi://Gtk';
import {gettext as _} from 'gettext';

import {toggleClass} from '../util.js';

export const BassTile = GObject.registerClass({
    GTypeName: 'NothingSkin_BassTile',
}, class BassTile extends Gtk.Box {
    _init(store) {
        super._init({
            orientation: Gtk.Orientation.VERTICAL,
            spacing: 2,
            css_classes: ['nx-tile'],
        });

        this._store = store;
        this._levelCount = store.model.bassEnhanceLevel;
        this._syncing = false;

        this._state = new Gtk.Label({xalign: 0, css_classes: ['nx-card-sub']});

        this._switch = new Gtk.Switch({
            valign: Gtk.Align.CENTER,
            halign: Gtk.Align.START,
            tooltip_text: _('Enhances bass in real time'),
        });
        this._switch.connect('notify::active', () => {
            if (!this._syncing)
                store.set('bass-enable', this._switch.active);
        });

        this._levels = new Gtk.Box({
            halign: Gtk.Align.END,
            hexpand: true,
            valign: Gtk.Align.CENTER,
            css_classes: ['nx-level-ticks'],
        });
        this._levelButtons = [];
        for (let level = 1; level <= this._levelCount; level++)
            this._levelButtons.push(this._addLevelButton(level));

        const controls = new Gtk.Box({spacing: 8, margin_top: 10});
        controls.append(this._switch);
        controls.append(this._levels);

        this.append(new Gtk.Label({
            label: _('Bass Enhancement'),
            xalign: 0,
            wrap: true,
            css_classes: ['nx-card-title'],
        }));
        this.append(this._state);
        this.append(new Gtk.Box({vexpand: true}));
        this.append(controls);

        this.sync();
    }

    _addLevelButton(level) {
        const button = new Gtk.Button({
            child: new Gtk.Box(),
            tooltip_text: `${_('Bass Enhancement Level')} ${level}`,
        });
        button.connect('clicked', () => this._store.set('bass-level', level));
        this._levels.append(button);

        return button;
    }

    sync() {
        const items = this._store.items;
        if (!items)
            return;

        const enabled = !!items['bass-enable'];
        const level = items['bass-level'] ?? 1;

        this._syncing = true;
        this._switch.active = enabled;
        this._syncing = false;

        this._state.label = enabled ? `${_('On')} · ${level}/${this._levelCount}` : _('Off');
        this._levels.sensitive = enabled;
        this._levelButtons.forEach((button, position) => {
            toggleClass(button, 'nx-lit', position < level);
        });
    }
});
