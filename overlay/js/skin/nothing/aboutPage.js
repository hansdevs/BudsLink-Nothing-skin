'use strict';
import Adw from 'gi://Adw';
import GObject from 'gi://GObject';
import {gettext as _} from 'gettext';

import {
    supportedAudioDualIcons, supportedAudioSingleIcons, supportedCaseIcons
} from '../../lib/widgets/iconGroups.js';
import {IconSelectorWidget} from '../../preferences/widgets/iconSelectorWidget.js';
import {macFromPath, pageToolbar} from './pageParts.js';

export const AboutPage = GObject.registerClass({
    GTypeName: 'NothingSkin_AboutPage',
}, class AboutPage extends Adw.NavigationPage {
    _init(store, devicePath) {
        super._init({title: _('About')});

        this._store = store;
        this._model = store.model;
        this._address = macFromPath(devicePath);
        this._facts = [];

        const page = new Adw.PreferencesPage();
        page.add(this._buildFactsGroup());
        page.add(this._buildIconSelector());
        this.child = pageToolbar(this.title, page);

        this._sync();
        this._stopWatching = store.watch(() => this._sync());
    }

    release() {
        this._stopWatching();
    }

    _buildFactsGroup() {
        const group = new Adw.PreferencesGroup();

        const addFact = (title, read) => {
            const row = new Adw.ActionRow({
                title,
                subtitle_selectable: true,
                css_classes: ['property'],
            });
            group.add(row);
            this._facts.push({row, read});
        };

        addFact(_('Name'), items => items['alias']);
        addFact(_('Model'), () => `${this._model.name} (${this._model.modelId})`);
        addFact(_('Firmware'), items => items['fw-version']);
        addFact(_('Serial number'), items => items['serial']);
        addFact(_('Bluetooth address'), () => this._address);

        return group;
    }

    _buildIconSelector() {
        const items = this._store.items;
        const hasCase = !!this._model.batteryCase;

        const selector = new IconSelectorWidget({
            iconList: this._model.batteryLR ? supportedAudioDualIcons : supportedAudioSingleIcons,
            initialIcon: items['icon'],
            caseIconList: hasCase ? supportedCaseIcons : [],
            initialCaseIcon: hasCase ? items['case'] : '',
            mac: this._address,
            fw: items['fw-version'],
            serial: items['serial'],
        });

        selector.connect('notify::selected-icon',
            () => this._store.set('icon', selector.selected_icon));

        if (hasCase) {
            selector.connect('notify::selected-case-icon',
                () => this._store.set('case', selector.selected_case_icon));
        }

        return selector;
    }

    _sync() {
        if (!this._store.items)
            return;

        for (const {row, read} of this._facts)
            row.subtitle = read(this._store.items) || '—';
    }
});
