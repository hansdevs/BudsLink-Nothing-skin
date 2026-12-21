'use strict';
import GObject from 'gi://GObject';
import Gtk from 'gi://Gtk';
import {gettext as _} from 'gettext';

import {DeviceArt, deviceIconName, deviceNameLabel} from './deviceArt.js';
import {findPhoto} from './photos.js';
import {readSavedDevice} from './savedDevices.js';

export const IdlePanel = GObject.registerClass({
    GTypeName: 'NothingSkin_IdlePanel',
}, class IdlePanel extends Gtk.Box {
    _init({device, settings, awaitingData, onConnect}) {
        super._init({
            orientation: Gtk.Orientation.VERTICAL,
            css_classes: ['nx-page'],
        });

        this._device = device;
        this._onConnect = onConnect;

        const savedIcon = readSavedDevice(settings, device.type, device.path)?.icon;
        const art = new DeviceArt({
            photo: findPhoto(settings, device),
            iconName: deviceIconName(device.icon, savedIcon),
        });
        art.setDimmed(!awaitingData);

        this._spinner = new Gtk.Spinner({spinning: true, width_request: 14, height_request: 14});
        this._status = new Gtk.Label({css_classes: ['nx-dim']});

        const statusLine = new Gtk.Box({spacing: 8, halign: Gtk.Align.CENTER, margin_top: 8});
        statusLine.append(this._spinner);
        statusLine.append(this._status);

        this._connectButton = new Gtk.Button({
            halign: Gtk.Align.CENTER,
            margin_top: 26,
            css_classes: ['nx-action'],
        });
        this._connectButton.connect('clicked', () => this._connect());

        this._failure = new Gtk.Label({
            label: _('Could not connect. Check that it is switched on and in range.'),
            wrap: true,
            justify: Gtk.Justification.CENTER,
            margin_top: 14,
            css_classes: ['nx-note'],
        });

        this.append(art);
        this.append(deviceNameLabel(device.alias));
        this.append(statusLine);
        this.append(this._connectButton);
        this.append(this._failure);

        if (awaitingData)
            this._showAwaitingData();
        else
            this._showDisconnected({failed: false});
    }

    _showAwaitingData() {
        this._spinner.visible = true;
        this._status.label = _('Connected. Reading the device…');
        this._connectButton.visible = false;
        this._failure.visible = false;
    }

    _showDisconnected({failed}) {
        this._spinner.visible = false;
        this._status.label = _('Not connected');
        this._connectButton.label = _('Connect').toUpperCase();
        this._connectButton.sensitive = true;
        this._failure.visible = failed;
    }

    _showConnecting() {
        this._spinner.visible = true;
        this._status.label = _('Looking for the device');
        this._connectButton.label = _('Connecting…').toUpperCase();
        this._connectButton.sensitive = false;
        this._failure.visible = false;
    }

    async _connect() {
        this._showConnecting();

        try {
            await this._onConnect(this._device.path);
        } catch {
            if (!this._destroyed)
                this._showDisconnected({failed: true});
        }
    }

    pressConnect() {
        if (this._connectButton.visible && this._connectButton.sensitive)
            this._connectButton.emit('clicked');
    }

    destroy() {
        this._destroyed = true;
    }
});
