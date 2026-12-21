'use strict';
import GLib from 'gi://GLib';

function stateFile() {
    return GLib.build_filenamev([GLib.get_user_data_dir(), 'nothing-skin-state.json']);
}

export function loadLastDevice() {
    try {
        const [, contents] = GLib.file_get_contents(stateFile());
        return JSON.parse(new TextDecoder().decode(contents)).lastDevice ?? null;
    } catch {
        return null;
    }
}

export function saveLastDevice(path) {
    try {
        GLib.file_set_contents(stateFile(), JSON.stringify({lastDevice: path}));
    } catch (e) {
        console.warn(`Nothing skin: last device not saved: ${e.message}`);
    }
}
