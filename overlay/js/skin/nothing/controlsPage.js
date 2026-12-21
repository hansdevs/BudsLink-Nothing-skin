'use strict';
import Adw from 'gi://Adw';
import GObject from 'gi://GObject';
import {gettext as _} from 'gettext';

import {CheckBoxesRowWidget} from '../../preferences/widgets/checkBoxesRowWidget.js';
import {DropDownRowWidget} from '../../preferences/widgets/dropDownRowWidget.js';
import {PhotoView} from '../photos.js';
import {
    actionTitle, controlGroupTitle, gestureTitle, isSameControl, noiseCycleByte, noiseCycleModes
} from './gestures.js';
import {pageToolbar} from './pageParts.js';

const SETTING = 'gestures';
const NOISE_CONTROL = 'noise-control';
const PHOTO_SIZE = 150;

export const ControlsPage = GObject.registerClass({
    GTypeName: 'NothingSkin_ControlsPage',
}, class ControlsPage extends Adw.NavigationPage {
    _init(store, photo) {
        super._init({title: _('Controls')});

        this._store = store;
        this._options = store.model.gestureOptions;
        this._savedGestures = store.items[SETTING] ?? [];
        this._noiseControlBytes = this._options.mapping.actions[NOISE_CONTROL] ?? [];

        const page = new Adw.PreferencesPage();

        if (photo) {
            const photoGroup = new Adw.PreferencesGroup();
            photoGroup.add(new PhotoView(photo, PHOTO_SIZE));
            page.add(photoGroup);
        }

        this._addControlGroups(page);
        this.child = pageToolbar(this.title, page);
    }

    _addControlGroups(page) {
        const groups = new Map();

        for (const slot of this._options.slots) {
            if (!groups.has(slot.group)) {
                const group = new Adw.PreferencesGroup({
                    title: controlGroupTitle(slot.group, this._store.model),
                });
                groups.set(slot.group, group);
                page.add(group);
            }

            for (const row of this._buildRows(slot))
                groups.get(slot.group).add(row);
        }
    }

    _buildRows(slot) {
        const gesture = this._options.gestures?.[slot.type];
        const typeByte = this._options.mapping.gestureTypes?.[slot.type];
        if (!gesture?.actions?.length || typeByte === undefined)
            return [];

        const control = {device: slot.device, buttonId: slot.buttonId, type: typeByte};
        const title = gestureTitle(slot.type, gesture.type);
        const offersNoiseControl =
            !!this._options.noiseControlModes && gesture.actions.includes(NOISE_CONTROL);
        const onlyNoiseControl = offersNoiseControl && gesture.actions.length === 1;

        const actionRow = onlyNoiseControl
            ? null : this._buildActionRow(title, gesture.actions, control);
        const cycleRow = offersNoiseControl ? this._buildNoiseCycleRow(title, control) : null;

        if (actionRow && cycleRow)
            this._showCycleOnlyForNoiseControl(actionRow, cycleRow);

        return [actionRow, cycleRow].filter(Boolean);
    }

    _savedAction(control) {
        return this._savedGestures.find(saved => isSameControl(saved, control))?.action;
    }

    _saveAction(control, action) {
        const saved = this._savedGestures.find(gesture => isSameControl(gesture, control));

        if (saved)
            saved.action = action;
        else
            this._savedGestures.push({...control, action});

        this._store.set(SETTING, this._savedGestures);
    }

    _actionByte(action) {
        const bytes = this._options.mapping.actions[action];
        return Array.isArray(bytes) ? bytes[0] : bytes;
    }

    _selectableValue(savedAction, values) {
        if (this._noiseControlBytes.includes(savedAction))
            return this._noiseControlBytes[0];

        return savedAction ?? values[0];
    }

    _buildActionRow(title, actions, control) {
        const values = actions.map(action => this._actionByte(action));

        const row = new DropDownRowWidget({
            title,
            options: actions.map(actionTitle),
            values,
            initialValue: this._selectableValue(this._savedAction(control), values),
        });
        row.connect('notify::selected-item', () => this._saveAction(control, row.selected_item));

        return row;
    }

    _buildNoiseCycleRow(title, control) {
        const row = new CheckBoxesRowWidget({
            rowTitle: _('Noise Control Cycle: ') + title,
            items: [
                {name: _('Off'), icon: 'bbm-anc-off-symbolic'},
                {name: _('Ambient'), icon: 'bbm-transperancy-symbolic'},
                {name: _('Noise Cancellation'), icon: 'bbm-anc-on-symbolic'},
            ],
            applyBtnName: _('Apply'),
            initialValue: noiseCycleModes(this._savedAction(control)),
            minRequired: 2,
        });
        row.compact_mode = true;

        row.connect('notify::toggled-value', () => {
            const byte = noiseCycleByte(row.toggled_value);
            if (byte)
                this._saveAction(control, byte);
        });

        return row;
    }

    _showCycleOnlyForNoiseControl(actionRow, cycleRow) {
        const update = () => {
            cycleRow.visible = this._noiseControlBytes.includes(actionRow.selected_item);
        };

        update();
        actionRow.connect('notify::selected-item', update);
    }
});
