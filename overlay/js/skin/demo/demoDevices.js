'use strict';
import GLib from 'gi://GLib';

import {createConfig, createProperties, DataHandler} from '../../lib/dataHandler.js';

export const DEMO_HEADPHONE_PATH = '/org/bluez/hci0/dev_2C_BE_EE_00_00_01';

const EARBUDS_PATH = '/org/bluez/hci0/dev_AC_80_0A_00_00_02';
const AIRPODS_PRO_PATH = '/org/bluez/hci0/dev_50_F3_51_00_00_03';
const AIRPODS_MAX_PATH = '/org/bluez/hci0/dev_08_FF_44_00_00_04';

const AIRPODS_PRO_MODALIAS = 'bluetooth:v004Cp2014d242F';
const AIRPODS_MAX_MODALIAS = 'bluetooth:v004Cp200AdD419';

const VARIANTS = ['nothing', 'multi', 'off', 'waiting', 'apple', 'empty'];
const SIMULATED_CONNECT_MS = 1400;

const NOISE_CANCELLATION = 3;
const AMBIENT = 2;

function withNoiseControl(config, transparencyName) {
    config.toggle1Title = 'Noise Control';
    config.toggle1Button1Icon = 'bbm-anc-off-symbolic';
    config.toggle1Button1Name = 'Off';
    config.toggle1Button2Icon = 'bbm-transperancy-symbolic';
    config.toggle1Button2Name = transparencyName;
    config.toggle1Button3Icon = 'bbm-anc-on-symbolic';
    config.toggle1Button3Name = 'Noise Cancellation';
    return config;
}

function handlerThatAppliesActions(config, props, apply) {
    const handler = new DataHandler(config, props);

    handler.connect('ui-action', (_handler, command, value) => {
        const next = apply({...handler.getProps()}, command, value);
        if (next)
            handler.setProps(next);
    });

    return handler;
}

function nothingHeadphoneHandler() {
    const config = withNoiseControl(createConfig(), 'Transparency');
    config.commonIcon = 'headphone1';
    config.albumArtIcon = 'headphone1';
    config.battery1Icon = 'headphone1';
    config.battery1ShowOnDisconnect = true;
    config.showSettingsButton = true;
    config.box1RadioTitle = 'Noise Cancellation Level';
    config.box1RadioButton = ['Low', 'Mid', 'High', 'Adaptive'];
    config.optionsBox1 = ['radio-button'];

    const props = createProperties();
    props.battery1Level = 80;
    props.battery1Status = 'discharging';
    props.computedBatteryLevel = 80;
    props.toggle1Visible = true;
    props.toggle1State = NOISE_CANCELLATION;
    props.optionsBoxVisible = 1;
    props.box1RadioButtonState = 3;

    return handlerThatAppliesActions(config, props, (next, command, value) => {
        if (command === 'toggle1State') {
            next.toggle1State = value;
            next.optionsBoxVisible = value === NOISE_CANCELLATION ? 1 : 0;
            return next;
        }

        if (command === 'box1RadioButtonState') {
            next.box1RadioButtonState = value;
            return next;
        }

        return null;
    });
}

function earbudsHandler({codecs = []} = {}) {
    const config = withNoiseControl(createConfig(), 'Ambient');
    config.commonIcon = 'earbuds-stem';
    config.battery1Icon = 'earbuds-stem-left';
    config.battery2Icon = 'earbuds-stem-right';
    config.battery3Icon = 'case-normal';
    config.battery1ShowOnDisconnect = true;
    config.battery2ShowOnDisconnect = true;
    config.showSettingsButton = true;
    config.optionsBox2 = ['slider', 'check-button'];
    config.box2SliderTitle = 'Ambient Level';
    config.box2CheckButton = ['Focus on Voice'];
    config.toggle2Title = 'Conversation Awareness';
    config.toggle2Button1Icon = 'bbm-ca-on-symbolic';
    config.toggle2Button1Name = 'On';
    config.toggle2Button2Icon = 'bbm-ca-off-symbolic';
    config.toggle2Button2Name = 'Off';
    config.labelIndicatorEnabled = codecs.length;

    const props = createProperties();
    props.battery1Level = 54;
    props.battery1Status = 'discharging';
    props.battery2Level = 17;
    props.battery2Status = 'discharging';
    props.battery3Level = 90;
    props.battery3Status = 'charging';
    props.computedBatteryLevel = 17;
    props.toggle1Visible = true;
    props.toggle1State = AMBIENT;
    props.optionsBoxVisible = 2;
    props.box2SliderValue = 60;
    props.box2CheckButton1State = 1;
    props.toggle2Visible = true;
    props.toggle2State = 2;
    props.labelIndicator1 = codecs[0] ?? '';
    props.labelIndicator2 = codecs[1] ?? '';

    return handlerThatAppliesActions(config, props, (next, command, value) => {
        if (!(command in next))
            return null;

        next[command] = value;
        if (command === 'toggle1State')
            next.optionsBoxVisible = value === AMBIENT ? 2 : 0;

        return next;
    });
}

function airpodsMaxHandler() {
    const config = withNoiseControl(createConfig(), 'Transparency');
    config.commonIcon = 'headphone1';
    config.battery1Icon = 'headphone1';
    config.battery1ShowOnDisconnect = true;
    config.showSettingsButton = true;

    const props = createProperties();
    props.battery1Level = 62;
    props.battery1Status = 'discharging';
    props.computedBatteryLevel = 62;
    props.toggle1Visible = true;
    props.toggle1State = NOISE_CANCELLATION;

    return handlerThatAppliesActions(config, props, (next, command, value) => {
        if (command !== 'toggle1State')
            return null;

        next.toggle1State = value;
        return next;
    });
}

function settingsOverrides() {
    try {
        return JSON.parse(GLib.getenv('BUDSLINK_DEMO_SET') ?? '{}');
    } catch {
        return {};
    }
}

function nothingHeadphoneSettings(alias) {
    return {
        path: DEMO_HEADPHONE_PATH,
        modelid: 'B170',
        alias,
        icon: 'headphone1',
        'fw-version': '1.0.1.74',
        'serial': 'SH10252532000123',
        'eq-preset': 0,
        'eq-custom': [3, -1, 2],
        'bass-enable': true,
        'bass-level': 3,
        'lowlatency': false,
        'inear-enable': true,
        'ring-state': 'stopped',
        'multipoint': true,
        'dev-mgmt': [
            {id: 'a0b1c2d3e4f5', name: 'Framework 13', connected: true, state: 1},
            {id: '102030405060', name: 'iPhone', connected: false, state: 1},
        ],
        'dev-mgmt-action': {seq: 0, action: 0, id: ''},
        'own-dev': 'a0b1c2d3e4f5',
        'gestures': [
            {device: 6, buttonId: 10, type: 1, action: 0x20},
            {device: 6, buttonId: 10, type: 7, action: 0x0B},
            {device: 6, buttonId: 1, type: 7, action: 0x0A},
        ],
        ...settingsOverrides(),
    };
}

function nothingHeadphone({connected, reporting}) {
    return {
        path: DEMO_HEADPHONE_PATH,
        alias: 'Nothing Headphone (1)',
        icon: 'audio-headset',
        modalias: '',
        type: 'nothingBuds',
        connected,
        dataHandler: reporting ? nothingHeadphoneHandler() : null,
    };
}

function sonyEarbuds() {
    return {
        path: EARBUDS_PATH,
        alias: 'WF-1000XM5',
        icon: 'audio-headset',
        modalias: '',
        type: 'sonyV2',
        connected: true,
        dataHandler: earbudsHandler({codecs: ['LDAC', 'DSEE EX']}),
    };
}

function airpodsPro({connected}) {
    return {
        path: AIRPODS_PRO_PATH,
        alias: 'AirPods Pro',
        icon: 'audio-headphones',
        modalias: AIRPODS_PRO_MODALIAS,
        type: 'airpods',
        connected,
        dataHandler: connected ? earbudsHandler() : null,
    };
}

function airpodsMax() {
    return {
        path: AIRPODS_MAX_PATH,
        alias: 'AirPods Max',
        icon: 'audio-headphones',
        modalias: AIRPODS_MAX_MODALIAS,
        type: 'airpods',
        connected: true,
        dataHandler: airpodsMaxHandler(),
    };
}

function devicesFor(variant) {
    switch (variant) {
        case 'multi':
            return [
                nothingHeadphone({connected: true, reporting: true}),
                sonyEarbuds(),
                airpodsPro({connected: false}),
            ];
        case 'off':
            return [nothingHeadphone({connected: false, reporting: false})];
        case 'waiting':
            return [nothingHeadphone({connected: true, reporting: false})];
        case 'apple':
            return [airpodsMax(), airpodsPro({connected: true})];
        case 'empty':
            return [];
        default:
            return [nothingHeadphone({connected: true, reporting: true})];
    }
}

export class DemoDevices {
    constructor(settings, requestedVariant) {
        this._settings = settings;
        this._changeListeners = [];

        const variant = VARIANTS.includes(requestedVariant) ? requestedVariant : 'nothing';
        this.devices = devicesFor(variant);

        this._applyAppearanceOverrides();

        if (this._headphone()?.connected)
            this._saveHeadphoneSettings();
    }

    _headphone() {
        return this.devices.find(device => device.path === DEMO_HEADPHONE_PATH);
    }

    _saveHeadphoneSettings() {
        this._settings.set_strv('nothing-buds-list',
            [JSON.stringify(nothingHeadphoneSettings(this._headphone().alias))]);
    }

    _applyAppearanceOverrides() {
        const scheme = GLib.getenv('BUDSLINK_DEMO_SCHEME');
        if (scheme === 'dark' || scheme === 'light')
            this._settings.set_string('dark-mode', scheme);

        const accent = GLib.getenv('BUDSLINK_DEMO_ACCENT');
        if (accent)
            this._settings.set_string('accent-color', accent);
    }

    onChange(listener) {
        this._changeListeners.push(listener);
    }

    connectDevice(path) {
        return new Promise((resolve, reject) => {
            GLib.timeout_add(GLib.PRIORITY_DEFAULT, SIMULATED_CONNECT_MS, () => {
                const headphone = this._headphone();

                if (path !== DEMO_HEADPHONE_PATH || !headphone) {
                    reject(new Error('demo: device is off'));
                    return GLib.SOURCE_REMOVE;
                }

                headphone.connected = true;
                headphone.dataHandler = nothingHeadphoneHandler();
                this._saveHeadphoneSettings();
                resolve();

                for (const listener of this._changeListeners)
                    listener();

                return GLib.SOURCE_REMOVE;
            });
        });
    }
}
