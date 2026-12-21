'use strict';

const SETTINGS_KEY_BY_TYPE = {
    airpods: 'airpods-list',
    sonyV1: 'sony-list',
    sonyV2: 'sony-list',
    galaxyBuds: 'galaxy-buds-list',
    galaxybudslegacy: 'galaxy-buds-list',
    nothingBuds: 'nothing-buds-list',
    googleBuds: 'google-buds-list',
    redmiBuds: 'redmi-buds-list',
    senhBuds: 'senh-buds-list',
    boseBuds: 'bose-buds-list',
    edifierBuds: 'edifier-buds-list',
    opoBuds: 'opo-buds-list',
    cambridgeBuds: 'cambridge-buds-list',
    soundcore: 'soundcore-list',
    gfps: 'gfps-list',
};

export function readSavedDevice(settings, type, path) {
    const key = SETTINGS_KEY_BY_TYPE[type];
    if (!key || !settings)
        return null;

    for (const item of settings.get_strv(key)) {
        try {
            const saved = JSON.parse(item);
            if (saved.path === path)
                return saved;
        } catch {
            continue;
        }
    }

    return null;
}
