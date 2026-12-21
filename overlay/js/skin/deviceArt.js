'use strict';
import GObject from 'gi://GObject';
import Gtk from 'gi://Gtk';
import Pango from 'gi://Pango';

import {PhotoView} from './photos.js';
import {removeChildren, toggleClass} from './util.js';

const PLATE_SHARE = 0.63;
const ICON_SHARE = 0.46;

export function deviceIconName(bluezIcon, savedIcon) {
    if (savedIcon)
        return `bbm-${savedIcon}-symbolic`;

    const isHeadphone = bluezIcon === 'audio-headset' || bluezIcon === 'audio-headphones';
    return isHeadphone ? 'bbm-audio-headphones-symbolic' : 'bbm-earbuds-symbolic';
}

export function deviceNameLabel(alias) {
    return new Gtk.Label({
        label: alias,
        justify: Gtk.Justification.CENTER,
        wrap: true,
        wrap_mode: Pango.WrapMode.WORD_CHAR,
        lines: 2,
        ellipsize: Pango.EllipsizeMode.END,
        margin_top: 4,
        css_classes: ['nx-device-name'],
    });
}

export const DeviceArt = GObject.registerClass({
    GTypeName: 'NothingSkin_DeviceArt',
}, class DeviceArt extends Gtk.Box {
    _init({photo = null, iconName = '', size = 236} = {}) {
        super._init({
            halign: Gtk.Align.CENTER,
            valign: Gtk.Align.CENTER,
        });

        this._size = size;

        if (photo)
            this.append(new PhotoView(photo, size));
        else
            this.showIcon(iconName);
    }

    showIcon(iconName) {
        removeChildren(this);

        const plateSize = Math.round(this._size * PLATE_SHARE);
        const margin = Math.round((this._size - plateSize) / 2);

        const plate = new Gtk.Box({
            width_request: plateSize,
            height_request: plateSize,
            margin_top: margin,
            margin_bottom: margin,
            css_classes: ['nx-art-plate'],
        });
        plate.append(new Gtk.Image({
            icon_name: iconName,
            pixel_size: Math.round(plateSize * ICON_SHARE),
            hexpand: true,
            halign: Gtk.Align.CENTER,
        }));

        this.append(plate);
    }

    setDimmed(dimmed) {
        toggleClass(this, 'nx-art-off', dimmed);
    }
});
