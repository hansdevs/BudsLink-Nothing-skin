'use strict';
import {gettext as _} from 'gettext';

const NOISE_CYCLE_BYTE_BY_MODES = {
    0b101: 0x14,
    0b110: 0x16,
    0b111: 0x0A,
    0b011: 0x15,
};

const NOISE_CYCLE_MODES_BY_BYTE = {
    0x14: 0b101,
    0x16: 0b110,
    0x0A: 0b111,
    0x15: 0b011,
};

export function noiseCycleByte(modes) {
    return NOISE_CYCLE_BYTE_BY_MODES[modes];
}

export function noiseCycleModes(byte) {
    return NOISE_CYCLE_MODES_BY_BYTE[byte] ?? 0;
}

export function gestureTitle(slotType, pressType) {
    const titles = {
        'single-tap': _('Single Tap'),
        'double-tap': _('Double Tap'),
        'triple-tap': _('Triple Tap'),
        'action-hold-tap': _('Tap and Hold'),
        'double-action-hold-tap': _('Double Tap and Hold'),
        'both-buds-action-tap': _('Tap Both Buds'),

        'single-press': _('Single Press'),
        'double-press': _('Double Press'),
        'triple-press': _('Triple Press'),
        'action-hold-press': _('Press and Hold'),
        'double-action-hold-press': _('Double Press and Hold'),
        'both-buds-action-press': _('Press Both Buds'),

        'single-pinch': _('Single Pinch'),
        'double-pinch': _('Double Pinch'),
        'triple-pinch': _('Triple Pinch'),
        'action-hold-pinch': _('Pinch and Hold'),
        'double-action-hold-pinch': _('Double Pinch and Hold'),
        'both-buds-action-pinch': _('Pinch Both Buds'),

        'roller-action-hold-press': _('Press and Hold'),
        'slider-single-slide': _('Slide to Adjust'),

        'case-knob-single-press': _('Single Press'),
        'case-knob-double-press': _('Double Press'),
        'case-knob-triple-press': _('Triple Press'),
        'case-knob-action-hold-press': _('Press and Hold'),
        'case-knob-double-action-hold-press': _('Double Press and Hold'),
        'case-knob-rotate-rotate': _('Rotate'),
    };

    return titles[`${slotType}-${pressType}`] ?? _('Unknown Gesture');
}

export function actionTitle(action) {
    const titles = {
        'play-pause': _('Play / Pause'),
        'skip-back': _('Previous Track'),
        'skip-forward': _('Next Track'),
        'voice-assistant': _('Voice Assistant'),
        'volume-up': _('Volume Up'),
        'volume-down': _('Volume Down'),
        'volume-control': _('Volume Control'),
        'noise-control': _('Noise Control'),
        'anc-type': _('ANC Type'),
        'no-action': _('No Action'),
        'change-volume': _('Change Volume'),
        'channel-hop': _('Channel Hop'),
        'news-description': _('New Reporter'),
        'spatial-audio': _('Spatial Audio'),
        'mic-on-off': _('Mic On/Off'),
        'eq-preset': _('Equalizer Preset'),
        'super-mic': _('Walkie-Talkie'),
        'ultra-bass': _('Bass'),
        'treble-enhance': _('Treble'),
        'case-game-mode': _('Toggle Low Latency'),
        'essential-space': _('Essential Space'),
        'take-photo': _('Take Photo'),
        'recording': _('Start / Stop Recording'),
        'mic-mute': _('Mute / Unmute Mic'),
    };

    return titles[action] ?? action;
}

export function controlGroupTitle(group, model) {
    switch (group) {
        case 'single':
            return model.batterySingle ? _('Button') : _('Gesture Controls');
        case 'left':
            return _('Left Earbud');
        case 'right':
            return _('Right Earbud');
        case 'roller':
            return model.batterySingle ? _('Roller') : _('Roller Controls');
        case 'case-knob':
            return _('Charging Case');
        case 'slider':
            return _('Slider Controls');
        default:
            return _('Gesture Controls');
    }
}

export function isSameControl(saved, control) {
    const buttonMatches = control.buttonId === undefined || saved.buttonId === undefined ||
        saved.buttonId === control.buttonId;

    return saved.device === control.device && saved.type === control.type && buttonMatches;
}

function factoryGestures(model) {
    const hex = model?.gestureOptions?.default ?? '';
    const bytes = hex.match(/../g)?.map(pair => parseInt(pair, 16)) ?? [];
    const [count = 0, ...fields] = bytes;
    const gestures = [];

    for (let slot = 0; slot < count && slot * 4 + 3 < fields.length; slot++) {
        const [device, buttonId, type, action] = fields.slice(slot * 4, slot * 4 + 4);
        gestures.push({device, buttonId, type, action});
    }

    return gestures;
}

export function gesturesAreFactoryDefault(model, savedGestures = []) {
    return factoryGestures(model).every(factory => {
        const saved = savedGestures.find(gesture => isSameControl(gesture, factory));
        return !saved || saved.action === factory.action;
    });
}
