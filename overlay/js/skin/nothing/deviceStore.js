'use strict';
import {NothingBudsModelList} from '../../lib/devices/nothingBuds/nothingBudsConfig.js';

const SETTINGS_KEY = 'nothing-buds-list';

export class DeviceStore {
    constructor(settings, path) {
        this._settings = settings;
        this._path = path;
        this._watchers = new Set();
        this._read();

        this._changedId = settings.connect(`changed::${SETTINGS_KEY}`, () => {
            this._read();
            for (const watcher of [...this._watchers])
                watcher();
        });
    }

    _read() {
        const saved = this._settings.get_strv(SETTINGS_KEY).map(JSON.parse);

        this.items = saved.find(device => device.path === this._path) ?? null;
        this.model = this.items
            ? NothingBudsModelList.find(model => model.modelId === this.items.modelid) ?? null
            : null;
    }

    set(key, value) {
        const saved = this._settings.get_strv(SETTINGS_KEY);
        const position = saved.findIndex(item => JSON.parse(item).path === this._path);
        if (position === -1)
            return;

        const device = JSON.parse(saved[position]);
        device[key] = value;
        saved[position] = JSON.stringify(device);
        this._settings.set_strv(SETTINGS_KEY, saved);
    }

    watch(watcher) {
        this._watchers.add(watcher);
        return () => this._watchers.delete(watcher);
    }

    destroy() {
        if (this._changedId)
            this._settings.disconnect(this._changedId);

        this._changedId = 0;
        this._watchers.clear();
    }
}
