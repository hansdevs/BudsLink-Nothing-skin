'use strict';
import Adw from 'gi://Adw';
import GObject from 'gi://GObject';
import Gtk from 'gi://Gtk';
import {gettext as _} from 'gettext';

import {attachInTwoColumns} from '../tiles.js';
import {CustomBandsCard} from './customBandsCard.js';
import {noteLabel, pageToolbar, scrollable} from './pageParts.js';

const SETTING = 'eq-preset';

const DISPLAY_ORDER = [
    'balanced', 'more_bass', 'more_treble', 'voice', 'dirac', 'rock', 'electronic', 'pop',
    'enhance_vocals', 'classical', 'custom',
];

export function presetTitles() {
    return {
        balanced: _('Balanced'),
        voice: _('Vocals'),
        more_treble: _('Treble Boost'),
        more_bass: _('Bass Boost'),
        dirac: _('Dirac'),
        rock: _('Rock'),
        electronic: _('Electronic'),
        pop: _('Pop'),
        enhance_vocals: _('Vocal Boost'),
        classical: _('Classical'),
        custom: _('Custom'),
    };
}

export const EqualizerPage = GObject.registerClass({
    GTypeName: 'NothingSkin_EqualizerPage',
}, class EqualizerPage extends Adw.NavigationPage {
    _init(store) {
        super._init({title: _('Equalizer')});

        this._store = store;
        this._presets = store.model.eqPreset;
        this._syncing = false;

        const content = new Gtk.Box({
            orientation: Gtk.Orientation.VERTICAL,
            spacing: 6,
            valign: Gtk.Align.START,
            margin_top: 6,
            css_classes: ['nx-page'],
        });
        content.append(this._buildPresetGrid());

        this._foreignProfileNote = noteLabel(
            _('A sound profile set in another app is active. Pick a preset to replace it.'));
        this._foreignProfileNote.margin_bottom = 6;
        content.append(this._foreignProfileNote);

        if (this._presets.custom !== undefined) {
            this._customBands = new CustomBandsCard(store);
            content.append(this._customBands);
        }

        this.child = pageToolbar(this.title, scrollable(content));

        this._sync();
        this._stopWatching = store.watch(() => this._sync());
        this.connect('hidden', () => this._customBands?.writeNow());
    }

    release() {
        this._customBands?.writeNow();
        this._stopWatching();
    }

    _buildPresetGrid() {
        const titles = presetTitles();
        const names = Object.keys(this._presets)
            .filter(name => titles[name] !== undefined)
            .sort((a, b) => DISPLAY_ORDER.indexOf(a) - DISPLAY_ORDER.indexOf(b));

        let group = null;
        this._presetButtons = names.map(name => {
            const button = this._buildPresetButton(titles[name], this._presets[name], group);
            group ??= button;
            return {value: this._presets[name], button};
        });

        const grid = new Gtk.Grid({column_homogeneous: true, column_spacing: 6, row_spacing: 6});
        attachInTwoColumns(grid, this._presetButtons.map(({button}) => button));

        return grid;
    }

    _buildPresetButton(title, value, group) {
        const button = new Gtk.ToggleButton({label: title, css_classes: ['nx-preset']});
        button.get_child().xalign = 0;

        if (group)
            button.set_group(group);

        button.connect('toggled', () => {
            if (!this._syncing && button.active && this._store.items?.[SETTING] !== value)
                this._store.set(SETTING, value);
        });

        return button;
    }

    _sync() {
        if (!this._store.items)
            return;

        const current = this._store.items[SETTING];

        this._syncing = true;
        for (const {value, button} of this._presetButtons)
            button.active = value === current;
        this._syncing = false;

        this._foreignProfileNote.visible =
            !this._presetButtons.some(({value}) => value === current);

        if (this._customBands) {
            this._customBands.visible = current === this._presets.custom;
            this._customBands.showSavedValues();
        }
    }
});
