'use strict';
import GLib from 'gi://GLib';
import Graphene from 'gi://Graphene';
import Gtk from 'gi://Gtk';

import {createConfigureWindow} from '../../lib/confirueWindowlauncher.js';
import {DEMO_HEADPHONE_PATH} from './demoDevices.js';

const STARTUP_DELAY_MS = 700;
const PAGE_SETTLE_MS = 900;
const MAIN_SETTLE_MS = 300;

function readRequest() {
    const file = GLib.getenv('BUDSLINK_SHOT');
    if (!file)
        return null;

    const page = GLib.getenv('BUDSLINK_SHOT_PAGE') ?? '';

    return {
        file,
        page,
        scale: Number(GLib.getenv('BUDSLINK_SHOT_SCALE') ?? '2'),
        deviceIndex: Number(GLib.getenv('BUDSLINK_SHOT_DEVICE') ?? '-1'),
        settleMs: Number(GLib.getenv('BUDSLINK_SHOT_DELAY') ?? '0') ||
            (page ? PAGE_SETTLE_MS : MAIN_SETTLE_MS),
    };
}

function openStockSettingsWindow() {
    const stockWindow = createConfigureWindow({
        devicePath: DEMO_HEADPHONE_PATH,
        deviceType: 'nothingBuds',
    });
    stockWindow.present();

    return stockWindow;
}

function showRequestedView({page, deviceIndex}, {window, shell, menuButton}) {
    const path = shell.devicePaths[deviceIndex];
    if (path)
        shell.selectDevice(path);

    switch (page) {
        case '':
            return window;
        case 'menu':
            menuButton.popup();
            return menuButton.get_popover();
        case 'stock':
            return openStockSettingsWindow();
        case 'connect':
            shell.selectedPanel?.pressConnect?.();
            return window;
        default:
            shell.selectedPanel?.openPage?.(page);
            return window;
    }
}

function saveWidgetAsPng(widget, file, scale) {
    const width = widget.get_width();
    const height = widget.get_height();

    const snapshot = new Gtk.Snapshot();
    snapshot.scale(scale, scale);
    new Gtk.WidgetPaintable({widget}).snapshot(snapshot, width, height);

    const bounds = new Graphene.Rect();
    bounds.init(0, 0, width * scale, height * scale);

    widget.get_native().get_renderer()
        .render_texture(snapshot.to_node(), bounds)
        .save_to_png(file);

    print(`screenshot ${file} ${width}x${height} @${scale}`);
}

function after(milliseconds, action) {
    GLib.timeout_add(GLib.PRIORITY_DEFAULT, milliseconds, () => {
        action();
        return GLib.SOURCE_REMOVE;
    });
}

export function takeRequestedScreenshot(app, views) {
    const request = readRequest();
    if (!request)
        return;

    after(STARTUP_DELAY_MS, () => {
        const target = showRequestedView(request, views);

        after(request.settleMs, () => {
            try {
                saveWidgetAsPng(target, request.file, request.scale);
            } catch (e) {
                printerr(`screenshot failed: ${e.message}\n${e.stack}`);
            }

            app.quit();
        });
    });
}
