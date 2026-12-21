'use strict';
import Cairo from 'gi://cairo';
import GObject from 'gi://GObject';
import Gtk from 'gi://Gtk';

import {extractResource} from './resourceFile.js';
import {readSavedDevice} from './savedDevices.js';

const PHOTO_FOLDER = '/io/github/maniacx/BudsLink/skin/photos';
const APPLE_PRODUCT_CODE = /v004Cp([0-9A-Fa-f]{4})d/;

const PHOTOS = [
    {
        file: 'headphone1.png',
        type: 'nothingBuds',
        savedModels: ['B170'],
        name: /Nothing Headphone \(1\)/,
    },
    {
        file: 'airpods-max.png',
        type: 'airpods',
        appleProducts: ['200A', '201F', '202D'],
        name: /AirPods Max/i,
    },
    {
        file: 'airpods-pro.png',
        type: 'airpods',
        appleProducts: ['200E', '2014', '2024', '2027'],
        name: /AirPods Pro/i,
    },
];

const loadedPhotos = new Map();

function loadPhoto(file) {
    if (!loadedPhotos.has(file)) {
        try {
            loadedPhotos.set(file,
                Cairo.ImageSurface.createFromPNG(extractResource(`${PHOTO_FOLDER}/${file}`)));
        } catch (e) {
            console.warn(`Nothing skin: photo ${file} not loaded: ${e.message}`);
            loadedPhotos.set(file, null);
        }
    }

    return loadedPhotos.get(file);
}

export function findPhoto(settings, device) {
    const savedModel = readSavedDevice(settings, device.type, device.path)?.modelid;
    const appleProduct = device.modalias?.match(APPLE_PRODUCT_CODE)?.[1].toUpperCase();
    const candidates = PHOTOS.filter(photo => photo.type === device.type);

    const match =
        candidates.find(photo => savedModel && photo.savedModels?.includes(savedModel)) ??
        candidates.find(photo => appleProduct && photo.appleProducts?.includes(appleProduct)) ??
        candidates.find(photo => !savedModel && !appleProduct && photo.name.test(device.alias ?? ''));

    return match ? loadPhoto(match.file) : null;
}

export const PhotoView = GObject.registerClass({
    GTypeName: 'NothingSkin_PhotoView',
}, class PhotoView extends Gtk.DrawingArea {
    _init(photo, size) {
        super._init({
            content_width: size,
            content_height: size,
            halign: Gtk.Align.CENTER,
            valign: Gtk.Align.CENTER,
            accessible_role: Gtk.AccessibleRole.IMG,
        });

        this._photo = photo;
        this.set_draw_func(this._draw.bind(this));
    }

    _draw(_area, cr, width, height) {
        const photoWidth = this._photo.getWidth();
        const photoHeight = this._photo.getHeight();
        const scale = Math.min(width / photoWidth, height / photoHeight);

        cr.translate((width - photoWidth * scale) / 2, (height - photoHeight * scale) / 2);
        cr.scale(scale, scale);
        cr.setSourceSurface(this._photo, 0, 0);
        cr.getSource().setFilter(Cairo.Filter.BEST);
        cr.paint();
        cr.$dispose();
    }
});
