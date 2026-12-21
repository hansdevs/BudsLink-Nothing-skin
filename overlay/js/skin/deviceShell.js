'use strict';
import Adw from 'gi://Adw';
import GObject from 'gi://GObject';
import Gtk from 'gi://Gtk';
import {gettext as _} from 'gettext';

import {deviceIconName} from './deviceArt.js';
import {DevicePanel} from './devicePanel.js';
import {IdlePanel} from './idlePanel.js';
import {loadLastDevice, saveLastDevice} from './lastDevice.js';
import {findPhoto, PhotoView} from './photos.js';
import {readSavedDevice} from './savedDevices.js';
import {removeChildren} from './util.js';

const REPORTING = 'reporting';
const AWAITING_DATA = 'awaiting-data';
const DISCONNECTED = 'disconnected';

const STARTING_PAGE = 'starting';
const NO_DEVICE_PAGE = 'no-device';
const MAX_CONTENT_WIDTH = 460;

function stateOf(device) {
    if (!device.connected)
        return DISCONNECTED;

    return device.dataHandler ? REPORTING : AWAITING_DATA;
}

export const DeviceShell = GObject.registerClass({
    GTypeName: 'NothingSkin_DeviceShell',
}, class DeviceShell extends Gtk.Box {
    _init({settings, navView, window, onConnect, rememberSelection = true}) {
        super._init({orientation: Gtk.Orientation.VERTICAL});

        this._settings = settings;
        this._navView = navView;
        this._window = window;
        this._onConnect = onConnect;
        this._rememberSelection = rememberSelection;
        this._entries = new Map();
        this._selectedPath = rememberSelection ? loadLastDevice() : null;
        this._savedPath = this._selectedPath;
        this._pickedByUser = false;

        this._switcher = new Gtk.Box({
            spacing: 8,
            visible: false,
            css_classes: ['nx-chips'],
        });
        this.append(this._switcher);

        this._stack = new Gtk.Stack({
            transition_type: Gtk.StackTransitionType.CROSSFADE,
            transition_duration: 160,
            vexpand: true,
        });
        this._stack.add_named(new Gtk.Box(), STARTING_PAGE);
        this._stack.add_named(this._buildNoDevicePage(), NO_DEVICE_PAGE);
        this.append(this._stack);
    }

    get devicePaths() {
        return [...this._entries.keys()];
    }

    get selectedPanel() {
        return this._entries.get(this._selectedPath)?.panel ?? null;
    }

    _buildNoDevicePage() {
        const page = new Gtk.Box({
            orientation: Gtk.Orientation.VERTICAL,
            spacing: 10,
            valign: Gtk.Align.CENTER,
            margin_start: 30,
            margin_end: 30,
            margin_bottom: 60,
        });
        page.append(new Gtk.Label({
            label: _('No compatible device found'),
            wrap: true,
            justify: Gtk.Justification.CENTER,
            css_classes: ['nx-device-name'],
        }));
        page.append(new Gtk.Label({
            label: _('Pair your headphones or earbuds in Bluetooth settings. ' +
                'Supported ones show up here.'),
            wrap: true,
            justify: Gtk.Justification.CENTER,
            css_classes: ['nx-note'],
        }));

        return page;
    }

    setDevices(devices) {
        this._removeEntriesMissingFrom(devices);
        const justConnected = this._updateEntries(devices);

        this._entries = new Map(
            devices.map(device => [device.path, this._entries.get(device.path)]));

        this._chooseSelection(justConnected);
        this._rebuildSwitcher();
        this._showSelected();
    }

    selectDevice(path) {
        if (!this._entries.has(path))
            return;

        this._markPickedByUser(path);
        this._rebuildSwitcher();
        this._showSelected();
    }

    _markPickedByUser(path) {
        this._selectedPath = path;
        this._pickedByUser = true;
    }

    _removeEntriesMissingFrom(devices) {
        const present = new Set(devices.map(device => device.path));

        for (const [path, entry] of this._entries) {
            if (!present.has(path)) {
                this._removePage(entry);
                this._entries.delete(path);
            }
        }
    }

    _updateEntries(devices) {
        let justConnected = null;

        for (const device of devices) {
            const state = stateOf(device);
            const entry = this._entries.get(device.path);

            if (entry && this._isUnchanged(entry, device, state))
                continue;

            if (entry) {
                if (entry.state === DISCONNECTED && state !== DISCONNECTED)
                    justConnected = device.path;

                this._removePage(entry);
            }

            this._entries.set(device.path, this._buildEntry(device, state));
        }

        return justConnected;
    }

    _isUnchanged(entry, device, state) {
        return entry.state === state &&
            entry.device.dataHandler === device.dataHandler &&
            entry.device.alias === device.alias;
    }

    _buildPanel(device, state) {
        if (state === REPORTING) {
            return new DevicePanel({
                device,
                settings: this._settings,
                navView: this._navView,
                window: this._window,
            });
        }

        return new IdlePanel({
            device,
            settings: this._settings,
            awaitingData: state === AWAITING_DATA,
            onConnect: this._onConnect,
        });
    }

    _buildEntry(device, state) {
        const panel = this._buildPanel(device, state);
        const page = new Gtk.ScrolledWindow({
            hscrollbar_policy: Gtk.PolicyType.NEVER,
            child: new Adw.Clamp({maximum_size: MAX_CONTENT_WIDTH, child: panel}),
        });

        this._stack.add_named(page, device.path);
        return {device, state, panel, page};
    }

    _removePage(entry) {
        entry.panel.destroy();
        this._stack.remove(entry.page);
    }

    _chooseSelection(justConnected) {
        const selected = this._entries.get(this._selectedPath);
        const selectedIsLive = selected && selected.state !== DISCONNECTED;

        if (justConnected && !selectedIsLive) {
            this._selectedPath = justConnected;
            return;
        }

        if (selected && (this._pickedByUser || selectedIsLive))
            return;

        const firstLive = this.devicePaths.find(
            path => this._entries.get(path).state !== DISCONNECTED);

        if (firstLive)
            this._selectedPath = firstLive;
        else if (!selected)
            this._selectedPath = this.devicePaths[0] ?? null;
    }

    _switcherFace(entry) {
        const {device} = entry;
        const photo = findPhoto(this._settings, device);
        if (photo)
            return new PhotoView(photo, 30);

        const savedIcon = device.dataHandler?.getConfig().commonIcon ??
            readSavedDevice(this._settings, device.type, device.path)?.icon;

        return new Gtk.Image({
            icon_name: deviceIconName(device.icon, savedIcon),
            pixel_size: 20,
        });
    }

    _buildSwitcherButton(path, entry, group) {
        const isLive = entry.state !== DISCONNECTED;
        const face = new Gtk.Overlay({child: this._switcherFace(entry)});

        if (isLive) {
            face.add_overlay(new Gtk.Box({
                halign: Gtk.Align.END,
                valign: Gtk.Align.START,
                css_classes: ['nx-live-dot'],
            }));
        }

        const button = new Gtk.ToggleButton({
            child: face,
            valign: Gtk.Align.CENTER,
            active: path === this._selectedPath,
            tooltip_text: isLive
                ? entry.device.alias : `${entry.device.alias}: ${_('Not connected')}`,
            css_classes: isLive ? ['nx-chip'] : ['nx-chip', 'nx-off'],
        });

        if (group)
            button.set_group(group);

        button.connect('toggled', () => {
            if (!button.active || this._selectedPath === path)
                return;

            this._markPickedByUser(path);
            this._showSelected();
        });

        return button;
    }

    _rebuildSwitcher() {
        removeChildren(this._switcher);

        this._switcher.visible = this._entries.size > 1;
        if (!this._switcher.visible)
            return;

        let group = null;
        for (const [path, entry] of this._entries) {
            const button = this._buildSwitcherButton(path, entry, group);
            group ??= button;
            this._switcher.append(button);
        }
    }

    _showSelected() {
        if (this._entries.size === 0) {
            this._stack.visible_child_name = NO_DEVICE_PAGE;
            return;
        }

        this._stack.visible_child_name = this._selectedPath;

        if (this._rememberSelection && this._savedPath !== this._selectedPath) {
            this._savedPath = this._selectedPath;
            saveLastDevice(this._selectedPath);
        }
    }

    destroy() {
        for (const entry of this._entries.values())
            entry.panel.destroy();

        this._entries.clear();
        this._navView = null;
        this._window = null;
    }
});
