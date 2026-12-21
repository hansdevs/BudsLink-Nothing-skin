'use strict';

import Adw from 'gi://Adw';
import Gtk from 'gi://Gtk';
import Gdk from 'gi://Gdk';

const MODE_KEY = 'dark-mode';
const ACCENT_KEY = 'accent-color';

const MODE_LIGHT = 'light';
const MODE_DARK = 'dark';

const ACCENT_VARIABLE_PREFIX = '--accent-';
const ACCENTS_NEEDING_DARK_TEXT = ['--accent-yellow'];

const COLOR_SCHEME_BY_MODE = {
    [MODE_LIGHT]: Adw.ColorScheme.FORCE_LIGHT,
    [MODE_DARK]: Adw.ColorScheme.FORCE_DARK,
};

function accentStylesheet(accent) {
    if (!accent?.startsWith(ACCENT_VARIABLE_PREFIX))
        return '';

    const textColor = ACCENTS_NEEDING_DARK_TEXT.includes(accent) ? '#000000' : '#ffffff';
    return `:root { --nx-accent: var(${accent}); --nx-on-fg: ${textColor}; }`;
}

export class ThemeManager {
    constructor(app, settings) {
        this._settings = settings;
        this._styleManager = app.get_style_manager();

        this._accentProvider = new Gtk.CssProvider();
        Gtk.StyleContext.add_provider_for_display(
            Gdk.Display.get_default(),
            this._accentProvider,
            Gtk.STYLE_PROVIDER_PRIORITY_APPLICATION + 1
        );

        this._modeId = settings.connect(`changed::${MODE_KEY}`, () => this._applyDarkMode());
        this._accentId = settings.connect(`changed::${ACCENT_KEY}`, () => this._applyAccentColor());

        this._applyDarkMode();
        this._applyAccentColor();
    }

    _applyDarkMode() {
        const mode = this._settings.get_string(MODE_KEY);
        this._styleManager.color_scheme = COLOR_SCHEME_BY_MODE[mode] ?? Adw.ColorScheme.DEFAULT;
    }

    _applyAccentColor() {
        this._accentProvider.load_from_string(
            accentStylesheet(this._settings.get_string(ACCENT_KEY)));
    }

    destroy() {
        if (!this._settings)
            return;

        this._settings.disconnect(this._modeId);
        this._settings.disconnect(this._accentId);

        Gtk.StyleContext.remove_provider_for_display(
            Gdk.Display.get_default(), this._accentProvider);

        this._accentProvider = null;
        this._settings = null;
        this._styleManager = null;
    }
}
