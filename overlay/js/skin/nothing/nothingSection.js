'use strict';
import GObject from 'gi://GObject';
import Gtk from 'gi://Gtk';
import {gettext as _} from 'gettext';

import {attachInTwoColumns, makeRowTile, makeTile} from '../tiles.js';
import {AboutPage} from './aboutPage.js';
import {BassTile} from './bassTile.js';
import {ControlsPage} from './controlsPage.js';
import {DeviceSettingsPage, hasDeviceSettings} from './deviceSettingsPage.js';
import {DeviceStore} from './deviceStore.js';
import {EqualizerPage, presetTitles} from './equalizerPage.js';
import {gesturesAreFactoryDefault} from './gestures.js';

const ROOT_PAGE_TAG = 'devices';

export const NothingSection = GObject.registerClass({
    GTypeName: 'NothingSkin_NothingSection',
}, class NothingSection extends Gtk.Box {
    _init({settings, path, navView, window, photo}) {
        super._init({
            orientation: Gtk.Orientation.VERTICAL,
            spacing: 6,
        });

        this._path = path;
        this._navView = navView;
        this._window = window;
        this._photo = photo;
        this._store = new DeviceStore(settings, path);
        this._model = this._store.model;
        this._openPages = new Set();
        this._pageBuilders = {};
        this._syncers = [];

        if (!this._model) {
            this.visible = false;
            return;
        }

        const grid = new Gtk.Grid({column_homogeneous: true, column_spacing: 6, row_spacing: 6});
        attachInTwoColumns(grid, this._buildTiles());
        this.append(grid);
        this.append(this._buildAboutTile());

        this._sync();
        this._stopWatching = this._store.watch(() => this._sync());
        this._poppedId = navView.connect('popped', (_view, page) => this._releasePage(page));
    }

    _releasePage(page) {
        if (this._openPages.delete(page))
            page.release?.();
    }

    _buildTiles() {
        const tiles = [];

        if (this._model.bassEnhanceLevel)
            tiles.push(this._buildBassTile());

        if (this._model.eqPreset)
            tiles.push(this._buildEqualizerTile());

        if (this._model.gestureOptions)
            tiles.push(this._buildControlsTile());

        if (hasDeviceSettings(this._model))
            tiles.push(this._buildDeviceSettingsTile());

        return tiles;
    }

    _buildPageTile({name, title, iconName, buildPage, subtitle}) {
        this._pageBuilders[name] = buildPage;

        const tile = makeTile({title, iconName, onActivate: () => this.openPage(name)});
        if (subtitle)
            this._syncers.push(() => tile.setSubtitle(subtitle()));

        return tile.widget;
    }

    _buildBassTile() {
        const tile = new BassTile(this._store);
        this._syncers.push(() => tile.sync());
        return tile;
    }

    _buildEqualizerTile() {
        const titles = presetTitles();
        const presets = this._model.eqPreset;

        return this._buildPageTile({
            name: 'equalizer',
            title: _('Equalizer'),
            iconName: 'bbm-eq-symbolic',
            buildPage: () => new EqualizerPage(this._store),
            subtitle: () => {
                const current = this._store.items['eq-preset'];
                const name = Object.keys(presets).find(key => presets[key] === current);
                return titles[name] ?? _('Custom');
            },
        });
    }

    _buildControlsTile() {
        return this._buildPageTile({
            name: 'controls',
            title: _('Controls'),
            iconName: 'nx-controls-symbolic',
            buildPage: () => new ControlsPage(this._store, this._photo),
            subtitle: () => gesturesAreFactoryDefault(this._model, this._store.items['gestures'])
                ? _('Default') : _('Customised'),
        });
    }

    _buildDeviceSettingsTile() {
        return this._buildPageTile({
            name: 'settings',
            title: _('Device settings'),
            iconName: 'bbm-settings-symbolic',
            buildPage: () => new DeviceSettingsPage(this._store, this._window),
        });
    }

    _buildAboutTile() {
        this._pageBuilders.about = () => new AboutPage(this._store, this._path);

        const tile = makeRowTile({title: _('About'), onActivate: () => this.openPage('about')});
        this._syncers.push(() => {
            const firmware = this._store.items['fw-version'];
            tile.setSubtitle(firmware ? `${this._model.name} · ${firmware}` : this._model.name);
        });

        return tile.widget;
    }

    _sync() {
        if (!this._store.items)
            return;

        for (const sync of this._syncers)
            sync();
    }

    openPage(name) {
        const buildPage = this._pageBuilders[name];
        if (!buildPage || !this._store.items)
            return;

        const page = buildPage();
        this._openPages.add(page);
        this._navView.push(page);
    }

    destroy() {
        if (this._openPages.has(this._navView.get_visible_page()))
            this._navView.pop_to_tag(ROOT_PAGE_TAG);

        for (const page of [...this._openPages])
            this._releasePage(page);

        if (this._poppedId)
            this._navView.disconnect(this._poppedId);

        this._stopWatching?.();
        this._store.destroy();
    }
});
