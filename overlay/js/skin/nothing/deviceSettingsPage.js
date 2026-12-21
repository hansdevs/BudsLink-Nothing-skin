'use strict';
import Adw from 'gi://Adw';
import GLib from 'gi://GLib';
import GObject from 'gi://GObject';
import {gettext as _} from 'gettext';

import {BtDeviceState, EarTipStatus} from '../../lib/devices/commonEmuns.js';
import {DeviceManagementRow} from '../../preferences/widgets/deviceMgmtRowWidget.js';
import {EarTipFitTestRow} from '../../preferences/widgets/earTipFitTestRow.js';
import {RingMyBudsRow} from '../../preferences/widgets/ringMyBudsRow.js';
import {pageToolbar, rowIcon, singleRowGroup} from './pageParts.js';

const FIT_TEST_TIMEOUT_SECONDS = 10;
const DEFAULT_MAX_CONNECTIONS = 2;

export function hasDeviceSettings(model) {
    return !!(model.lowLatencyMode || model.inEarDetection || model.spatialAudioSwitch ||
        model.fitTest || model.dualConnection || model.ring);
}

export const DeviceSettingsPage = GObject.registerClass({
    GTypeName: 'NothingSkin_DeviceSettingsPage',
}, class DeviceSettingsPage extends Adw.NavigationPage {
    _init(store, window) {
        super._init({title: _('Device settings')});

        this._store = store;
        this._model = store.model;
        this._window = window;
        this._syncers = [];
        this._fitTestTimeoutId = 0;

        this._page = new Adw.PreferencesPage();
        this._addSwitches();

        if (this._model.fitTest)
            this._addFitTest();

        if (this._model.dualConnection)
            this._addDualConnection();

        if (this._model.ring)
            this._addFindDevice();

        this.child = pageToolbar(this.title, this._page);

        this._stopWatching = store.watch(() => this._sync());
        this.connect('hidden', () => this._stopWhatThisPageStarted());
    }

    release() {
        this._stopWhatThisPageStarted();
        this._stopWatching();
    }

    _sync() {
        if (!this._store.items)
            return;

        for (const sync of this._syncers)
            sync(this._store.items);
    }

    _addSwitches() {
        const isHeadphone = this._model.batterySingle;

        if (this._model.lowLatencyMode) {
            this._addSwitch({
                setting: 'lowlatency',
                title: _('Low lag mode'),
                icon: 'nx-bolt-symbolic',
                note: _('Minimise latency for an improved gaming experience.'),
            });
        }

        if (this._model.inEarDetection) {
            this._addSwitch({
                setting: 'inear-enable',
                title: isHeadphone ? _('Over-ear detection') : _('In-ear detection'),
                icon: 'nx-wear-symbolic',
                note: isHeadphone
                    ? _('Automatically play audio when headphones are on and pause when removed.')
                    : _('Automatically play audio when earbuds are in and pause when removed.'),
            });
        }

        if (this._model.spatialAudioSwitch) {
            this._addSwitch({
                setting: 'spatial',
                title: _('Spatial Audio'),
                icon: 'bbm-spatial-still-symbolic',
                note: _('Add depth for a more immersive experience'),
            });
        }
    }

    _addSwitch({setting, title, icon, note}) {
        const row = new Adw.SwitchRow({title, active: !!this._store.items[setting]});
        row.add_prefix(rowIcon(icon));

        let syncing = false;
        row.connect('notify::active', () => {
            if (!syncing)
                this._store.set(setting, row.active);
        });
        this._syncers.push(items => {
            syncing = true;
            row.active = !!items[setting];
            syncing = false;
        });

        this._page.add(singleRowGroup(row, note));
    }

    _clearFitTestTimeout() {
        if (this._fitTestTimeoutId)
            GLib.source_remove(this._fitTestTimeoutId);

        this._fitTestTimeoutId = 0;
    }

    _addFitTest() {
        this._fitTestRow = new EarTipFitTestRow(this._window, this._store.items['icon']);

        this._fitTestRow.connect('start-test', () => {
            this._store.set('fit-test-result', null);
            this._store.set('fit-test-op', {action: 'start', ts: Date.now()});

            this._clearFitTestTimeout();
            this._fitTestTimeoutId = GLib.timeout_add_seconds(
                GLib.PRIORITY_DEFAULT, FIT_TEST_TIMEOUT_SECONDS, () => {
                    this._fitTestTimeoutId = 0;
                    this._fitTestRow.updateStatus(EarTipStatus.Error, EarTipStatus.Error);
                    return GLib.SOURCE_REMOVE;
                });
        });

        this._fitTestRow.connect('cancel-test', () => {
            this._clearFitTestTimeout();
            this._store.set('fit-test-result', null);
            this._store.set('fit-test-op', {action: 'stop', ts: Date.now()});
        });

        this._syncers.push(items => {
            const result = items['fit-test-result'];
            if (result && this._fitTestRow.isTestInProgress()) {
                this._clearFitTestTimeout();
                this._fitTestRow.updateStatus(result.left, result.right);
            }

            this._fitTestRow.updateIcon(items['icon']);
        });

        this._page.add(singleRowGroup(this._fitTestRow));
    }

    _addDualConnection() {
        const maxConnections = this._model.maxConnected ?? DEFAULT_MAX_CONNECTIONS;

        const row = new DeviceManagementRow(
            this._window,
            this._store.items['dev-mgmt'] ?? [],
            this._store.items['own-dev'],
            '',
            {
                maxConnected: maxConnections,
                hasMultipointSwitch: true,
                hasPairMode: false,
                hasRoutingIndicator: false,
                hasRoutingControl: false,
                hasActiveFix: false,
                hasConnectDisconnectOnly: true,
                showMac: true,
                refreshOnWindowOpen: false,
            }
        );
        row.title = _('Dual connection');
        row.add_prefix(rowIcon('nx-layers-symbolic'));
        row.active = this._store.items['multipoint'] ?? false;

        let syncing = false;
        row.connect('notify::active', () => {
            if (!syncing)
                this._store.set('multipoint', row.active);
        });

        let actionSequence = this._store.items['dev-mgmt-action']?.seq ?? 0;
        row.connect('device-action', (_row, action, id) => {
            const devices = this._store.items['dev-mgmt'] ?? [];
            const device = devices.find(candidate => candidate.id === id);

            if (device) {
                device.state = BtDeviceState.Processing;
                this._store.set('dev-mgmt', devices);
                row.updateDevices(devices);
            }

            actionSequence ^= 1;
            this._store.set('dev-mgmt-action', {seq: actionSequence, action, id});
        });

        this._syncers.push(items => {
            syncing = true;
            row.active = items['multipoint'] ?? false;
            syncing = false;
            row.updateDevices(items['dev-mgmt'] ?? []);
        });

        const note = _('Connect up to %d devices at the same time. This can shorten battery life.')
            .replace('%d', `${maxConnections}`);
        this._page.add(singleRowGroup(row, note));
    }

    _addFindDevice() {
        const isHeadphone = this._model.batterySingle;
        this._ringsEachSide = !this._model.ringLegacy && !isHeadphone;

        const row = new RingMyBudsRow({
            dual: this._ringsEachSide,
            title: isHeadphone ? _('Find my headphones') : _('Find my earbuds'),
            subtitle: '',
        });
        row.add_prefix(rowIcon('nx-pin-symbolic'));

        row.connect('notify::status', () => this._store.set('ring-state', row.status));
        if (this._ringsEachSide) {
            row.connect('notify::status-left',
                () => this._store.set('ring-state-left', row.statusLeft));
        }

        const note = isHeadphone
            ? _('Plays a loud sound on the headphones. Take them off first.')
            : _('Plays a loud sound on the earbuds. Take them out first.');
        this._page.add(singleRowGroup(row, note));
    }

    _stopRinging() {
        const items = this._store.items;
        if (!this._model.ring || !items)
            return;

        if (items['ring-state'] === 'playing')
            this._store.set('ring-state', 'stopped');

        if (this._ringsEachSide && items['ring-state-left'] === 'playing')
            this._store.set('ring-state-left', 'stopped');
    }

    _stopFitTest() {
        this._clearFitTestTimeout();

        if (this._fitTestRow?.isTestInProgress())
            this._store.set('fit-test-op', {action: 'stop', ts: Date.now()});
    }

    _stopWhatThisPageStarted() {
        this._stopRinging();
        this._stopFitTest();
    }
});
