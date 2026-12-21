'use strict';
import GObject from 'gi://GObject';
import Gtk from 'gi://Gtk';
import {gettext as _} from 'gettext';

import {BatteryStrip} from './batteryStrip.js';
import {DeviceArt, deviceIconName, deviceNameLabel} from './deviceArt.js';
import {ModeOptions} from './modeOptions.js';
import {ModeSelector} from './modeSelector.js';
import {findPhoto} from './photos.js';
import {readSavedDevice} from './savedDevices.js';
import {makeRowTile} from './tiles.js';
import {NothingSection} from './nothing/nothingSection.js';

const NOTHING_TYPE = 'nothingBuds';

function hasModes(config, prefix) {
    return !!(config[`${prefix}Button1Icon`] && config[`${prefix}Button2Icon`]);
}

export const DevicePanel = GObject.registerClass({
    GTypeName: 'NothingSkin_DevicePanel',
}, class DevicePanel extends Gtk.Box {
    _init({device, settings, navView, window}) {
        super._init({
            orientation: Gtk.Orientation.VERTICAL,
            css_classes: ['nx-page'],
        });

        this._device = device;
        this._dataHandler = device.dataHandler;
        this._ownedParts = [];

        const config = this._dataHandler.getConfig();
        const isNothing = device.type === NOTHING_TYPE &&
            !!readSavedDevice(settings, device.type, device.path);

        this._photo = findPhoto(settings, device);
        this._art = new DeviceArt({
            photo: this._photo,
            iconName: deviceIconName(device.icon, config.commonIcon),
        });
        this.append(this._art);
        this.append(deviceNameLabel(device.alias));

        this._reportedFacts = new Gtk.Label({
            margin_top: 6,
            visible: false,
            css_classes: ['nx-caps'],
        });
        this.append(this._reportedFacts);

        const battery = this._own(new BatteryStrip(this._dataHandler));
        battery.margin_top = 14;
        battery.margin_bottom = 20;
        this.append(battery);

        this._cards = new Gtk.Box({orientation: Gtk.Orientation.VERTICAL, spacing: 6});
        this.append(this._cards);

        if (hasModes(config, 'toggle1'))
            this._firstModesCard = this._addFirstModesCard(isNothing);

        if (hasModes(config, 'toggle2'))
            this._secondModesCard = this._addSecondModesCard();

        if (isNothing)
            this._nothingSection = this._addNothingSection(settings, navView, window);
        else
            this._settingsTile = this._addStockSettingsTile();

        this._sync();
        this._propsId = this._dataHandler.connect('properties-changed', () => this._sync());
        this._configId = this._dataHandler.connect('configuration-changed', () => {
            this._refreshIcon();
            this._sync();
        });
    }

    _own(part) {
        this._ownedParts.push(part);
        return part;
    }

    _addCard(...children) {
        const card = new Gtk.Box({
            orientation: Gtk.Orientation.VERTICAL,
            spacing: 16,
            css_classes: ['nx-card'],
        });

        for (const child of children)
            card.append(child);

        this._cards.append(card);
        return card;
    }

    _addFirstModesCard(isNothing) {
        return this._addCard(
            this._own(new ModeSelector(this._dataHandler, {reversed: isNothing})),
            this._own(new ModeOptions(this._dataHandler, {showLevelTitle: !isNothing})));
    }

    _addSecondModesCard() {
        return this._addCard(this._own(new ModeSelector(this._dataHandler, {secondSet: true})));
    }

    _addNothingSection(settings, navView, window) {
        const section = new NothingSection({
            settings,
            path: this._device.path,
            navView,
            window,
            photo: this._photo,
        });

        this._cards.append(section);
        return section;
    }

    _addStockSettingsTile() {
        const tile = makeRowTile({
            title: _('Device settings'),
            onActivate: () => this._dataHandler.emitUIAction('settingsButtonClicked', 0),
        });

        this._cards.append(tile.widget);
        return tile;
    }

    _refreshIcon() {
        if (this._photo)
            return;

        const savedIcon = this._dataHandler.getConfig().commonIcon;
        this._art.showIcon(deviceIconName(this._device.icon, savedIcon));
    }

    _reportedFactsText(props, config) {
        return [props.labelIndicator1, props.labelIndicator2, props.labelIndicator3]
            .slice(0, config.labelIndicatorEnabled ?? 0)
            .filter(Boolean)
            .join('  ·  ')
            .toUpperCase();
    }

    _sync() {
        const props = this._dataHandler.getProps();
        const config = this._dataHandler.getConfig();

        if (this._firstModesCard)
            this._firstModesCard.visible = !!props.toggle1Visible;

        if (this._secondModesCard)
            this._secondModesCard.visible = !!props.toggle2Visible;

        if (this._settingsTile)
            this._settingsTile.widget.visible = !!config.showSettingsButton;

        this._reportedFacts.label = this._reportedFactsText(props, config);
        this._reportedFacts.visible = this._reportedFacts.label !== '';
    }

    openPage(name) {
        this._nothingSection?.openPage(name);
    }

    destroy() {
        this._dataHandler?.disconnect(this._propsId);
        this._dataHandler?.disconnect(this._configId);
        this._dataHandler = null;

        for (const part of this._ownedParts)
            part.destroy();

        this._ownedParts = [];
        this._nothingSection?.destroy();
        this._nothingSection = null;
    }
});
