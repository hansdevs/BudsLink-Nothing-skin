'use strict';
import Adw from 'gi://Adw';
import Gio from 'gi://Gio';
import Gtk from 'gi://Gtk';
import Gdk from 'gi://Gdk';
import GLib from 'gi://GLib';
import GObject from 'gi://GObject';
import GLibUnix from 'gi://GLibUnix';
import {gettext as _} from 'gettext';

import {initLogger, createLogger} from './lib/devices/logger.js';
import {SettingsButton} from './lib/widgets/settingsButton.js';
import {ThemeManager} from './lib/themeManager.js';
import {DbusService} from './lib/dbusService.js';
import {BluetoothClient} from './lib/bluetoothClient.js';
import {getBluezDeviceProxy} from './lib/bluezDeviceProxy.js';
import {initConfigureWindowLauncher} from './lib/confirueWindowlauncher.js';
import {EnhancedDeviceSupportManager} from './lib/enhancedDeviceSupportManager.js';

import {DeviceShell} from './skin/deviceShell.js';
import {registerFonts} from './skin/fonts.js';
import {makeHeaderBar} from './skin/headerBar.js';
import {DemoDevices} from './skin/demo/demoDevices.js';
import {takeRequestedScreenshot} from './skin/demo/screenshot.js';

Gio._promisify(Gio, 'bus_get');
Gio._promisify(Gio.DBusProxy, 'new');
Gio._promisify(Gio.DBusProxy, 'new_for_bus');
Gio._promisify(Gio.DBusProxy.prototype, 'call');
Gio._promisify(Gio.DBusConnection.prototype, 'call');
Gio._promisify(Gio.InputStream.prototype, 'read_bytes_async');
Gio._promisify(Gio.OutputStream.prototype, 'write_all_async');
Gio._promisify(Gio.DataInputStream.prototype, 'read_line_async');

const SIGINT = 2;
const SIGTERM = 15;
const BLUEZ_CONNECT_TIMEOUT_MS = 35000;

const STYLESHEET = '/io/github/maniacx/BudsLink/stylesheet.css';
const SKIN_ICONS = '/io/github/maniacx/BudsLink/skin/icons';
const ROOT_PAGE_TAG = 'devices';

const DEFAULT_WINDOW_SIZE = [384, 800];
const MINIMUM_WINDOW_SIZE = [340, 420];

const AppId = globalThis.pkg.name;
const DemoVariant = GLib.getenv('BUDSLINK_DEMO');

function resolveDataDir() {
    const installed = globalThis.pkg.datadir;
    const installedIcons = GLib.build_filenamev([installed, 'icons']);
    if (GLib.file_test(installedIcons, GLib.FileTest.IS_DIR))
        return installed;

    const srcRoot = GLib.getenv('MESON_SOURCE_ROOT');
    if (srcRoot) {
        const srcPath = GLib.build_filenamev([srcRoot, 'src']);
        if (GLib.file_test(GLib.build_filenamev([srcPath, 'icons']), GLib.FileTest.IS_DIR))
            return srcPath;
    }

    return installed;
}

const dataDir = resolveDataDir();

function requestedWindowSize() {
    const [width, height] = (GLib.getenv('BUDSLINK_SHOT_SIZE') ?? '').split('x').map(Number);
    return width && height ? [width, height] : DEFAULT_WINDOW_SIZE;
}

function followSystemColorScheme(cssProvider) {
    const gtkSettings = Gtk.Settings.get_default();

    gtkSettings.bind_property('gtk-interface-color-scheme',
        cssProvider, 'prefers-color-scheme', GObject.BindingFlags.SYNC_CREATE);
    gtkSettings.bind_property('gtk-interface-contrast',
        cssProvider, 'prefers-contrast', GObject.BindingFlags.SYNC_CREATE);
}

export const BudsLinkApplication = GObject.registerClass({
    GTypeName: 'BudsLinkApplication',
}, class BudsLinkApplication extends Adw.Application {
    _init() {
        super._init({
            application_id: AppId,
            flags: DemoVariant ? Gio.ApplicationFlags.NON_UNIQUE : Gio.ApplicationFlags.FLAGS_NONE,
        });

        this._isServiceHeld = false;
        this._isBackgroundHeld = false;
        this._isClientReady = false;

        this._log = createLogger('Main');

        this.connect('startup', () => {
            try {
                this._onStartup();
            } catch (e) {
                this._log.error(e);
            }
        });

        this.connect('activate', () => {
            try {
                this._onActivate();
            } catch (e) {
                this._log.error(e);
            }
        });

        this.connect('shutdown', () => {
            this.destroy();
        });

        this._sigtermId = GLibUnix.signal_add(
            GLib.PRIORITY_DEFAULT,
            SIGTERM,
            () => {
                this.quit();
                return GLib.SOURCE_REMOVE;
            }
        );

        this._sigintId = GLibUnix.signal_add(
            GLib.PRIORITY_DEFAULT,
            SIGINT,
            () => {
                this.quit();
                return GLib.SOURCE_REMOVE;
            }
        );

        this._compDevices = new Map();
        this._modaliasByPath = new Map();
    }

    vfunc_dbus_register(connection, objectPath) {
        if (!super.vfunc_dbus_register(connection, objectPath))
            return false;

        if (!DemoVariant)
            this._onDbusRegister(connection, objectPath);

        return true;
    }

    _onDbusRegister(connection, objectPath) {
        this._dbusService = new DbusService(connection, objectPath, this._holdService.bind(this),
            this._releaseService.bind(this));
    }

    _holdService() {
        if (this._releaseTimer) {
            GLib.source_remove(this._releaseTimer);
            this._releaseTimer = 0;
        }

        if (!this._isServiceHeld) {
            this._isServiceHeld = true;
            this.hold();
        }
    }

    _releaseService() {
        if (this._releaseTimer)
            return;

        this._releaseTimer = GLib.timeout_add_seconds(GLib.PRIORITY_DEFAULT, 5, () => {
            this._releaseTimer = 0;
            this.release();
            this._isServiceHeld = false;
            return GLib.SOURCE_REMOVE;
        });
    }

    _onStartup() {
        this.settings = DemoVariant
            ? Gio.Settings.new_with_backend(AppId, Gio.memory_settings_backend_new())
            : new Gio.Settings({schema_id: AppId});
        initLogger(this.settings);

        this._loadSkin();
        this._themeManager = new ThemeManager(this, this.settings);
        initConfigureWindowLauncher(this.settings);

        if (DemoVariant) {
            this._demoDevices = new DemoDevices(this.settings, DemoVariant);
            this._demoDevices.onChange(() => this._shell?.setDevices(this._demoDevices.devices));
            return;
        }

        this.airpodsEnabled = true;
        this.sonyEnabled = true;
        this.galaxyBudsEnabled = true;
        this.nothingBudsEnabled = true;
        this.googleBudsEnabled = true;
        this.redmiBudsEnabled = true;
        this.senhBudsEnabled = true;
        this.boseBudsEnabled = true;
        this.edifierBudsEnabled = true;
        this.opoBudsEnabled = true;
        this.cambridgeBudsEnabled = true;
        this.soundcoreEnabled = true;
        this.gfpsEnabled = true;

        this._client = new BluetoothClient();
        this._deviceManager = new EnhancedDeviceSupportManager(this);
        this._initialize();

        this._applyRunInBackground();
        this._bgSettingsId = this.settings.connect('changed::run-in-background',
            () => this._applyRunInBackground());
    }

    _loadSkin() {
        const display = Gdk.Display.get_default();

        registerFonts();

        this._styleProvider = new Gtk.CssProvider();
        this._styleProvider.load_from_resource(STYLESHEET);
        followSystemColorScheme(this._styleProvider);
        Gtk.StyleContext.add_provider_for_display(
            display, this._styleProvider, Gtk.STYLE_PROVIDER_PRIORITY_APPLICATION);

        const iconTheme = Gtk.IconTheme.get_for_display(display);
        iconTheme.add_search_path(GLib.build_filenamev([dataDir, 'icons']));
        iconTheme.add_resource_path(SKIN_ICONS);
    }

    _applyRunInBackground() {
        const enabled = this.settings.get_boolean('run-in-background');

        if (enabled && !this._isBackgroundHeld) {
            this._isBackgroundHeld = true;
            this.hold();
            this._log.info('run-in-background enabled');
        } else if (!enabled && this._isBackgroundHeld) {
            this._isBackgroundHeld = false;
            this.release();
            this._log.info('run-in-background disabled');
        }
    }

    _onActivate() {
        if (this._window) {
            this._window.present();
            return;
        }

        const [width, height] = requestedWindowSize();
        const [minimumWidth, minimumHeight] = MINIMUM_WINDOW_SIZE;

        this._window = new Adw.ApplicationWindow({
            application: this,
            default_width: width,
            default_height: height,
            width_request: minimumWidth,
            height_request: minimumHeight,
        });

        this._window.connect('close-request', () => {
            this._log.info('window close requested');
            this._shell?.destroy();
            this._shell = null;
            this._window = null;
            this._navView = null;
            return false;
        });

        const headerBar = makeHeaderBar(_('My devices'));
        const settingsButton = new SettingsButton(this.settings, headerBar.get_direction());
        settingsButton.add_css_class('nx-header-button');
        headerBar.pack_end(settingsButton);

        const toolbarView = new Adw.ToolbarView();
        toolbarView.add_top_bar(headerBar);

        this._navView = new Adw.NavigationView();
        this._navView.add(new Adw.NavigationPage({
            title: _('BudsLink'),
            child: toolbarView,
            tag: ROOT_PAGE_TAG,
        }));

        this._shell = new DeviceShell({
            settings: this.settings,
            navView: this._navView,
            window: this._window,
            onConnect: path => this._connectDevice(path),
            rememberSelection: !DemoVariant,
        });
        toolbarView.set_content(this._shell);

        this._window.set_content(this._navView);
        this._window.present();

        takeRequestedScreenshot(this, {
            window: this._window,
            shell: this._shell,
            menuButton: settingsButton,
        });

        if (this._demoDevices)
            this._shell.setDevices(this._demoDevices.devices);
        else
            this.sync();
    }

    async _connectDevice(path) {
        if (this._demoDevices) {
            await this._demoDevices.connectDevice(path);
            return;
        }

        this._log.info('connect requested from the window');
        await Gio.DBus.system.call(
            'org.bluez',
            path,
            'org.bluez.Device1',
            'Connect',
            null,
            null,
            Gio.DBusCallFlags.NONE,
            BLUEZ_CONNECT_TIMEOUT_MS,
            null
        );
    }

    async _initialize() {
        try {
            await this._client.initClient();
            this._isClientReady = true;
            this._sync();
            this._client.connect('devices-update', () => this._sync());
        } catch (e) {
            this._log.error(e);
        }
    }

    sync() {
        if (this._syncRunning) {
            this._syncPending = true;
            return;
        }

        this._syncRunning = true;

        do {
            this._syncPending = false;
            this._sync();
        } while (this._syncPending);

        this._syncRunning = false;
    }

    _modaliasOf(path) {
        if (!this._modaliasByPath.has(path))
            this._modaliasByPath.set(path, getBluezDeviceProxy(path).Modalias ?? '');

        return this._modaliasByPath.get(path);
    }

    _trackDataHandler(path, connected, dataHandler) {
        const tracked = this._compDevices.get(path);

        if (!connected) {
            if (tracked) {
                this._dbusService?.removeDevice(path);
                this._compDevices.delete(path);
            }

            return null;
        }

        const props = tracked ?? {dataHandler: null};
        this._compDevices.set(path, props);

        if (dataHandler && !props.dataHandler) {
            props.dataHandler = dataHandler;
            this._dbusService?.addDevice(path, dataHandler);
        }

        return props.dataHandler;
    }

    _sync() {
        if (!this._client)
            return;

        const supportedDevices = [];

        for (const [path, dev] of this._client.devices) {
            const deviceProp =
                this._deviceManager.onDeviceSync(path, dev.connected, dev.icon, dev.alias);
            const dataHandler =
                this._trackDataHandler(path, dev.connected, deviceProp.dataHandler);

            if (deviceProp.type) {
                supportedDevices.push({
                    path,
                    alias: dev.alias,
                    icon: dev.icon,
                    modalias: this._modaliasOf(path),
                    type: deviceProp.type,
                    connected: !!dev.connected,
                    dataHandler,
                });
            }
        }

        this._deviceManager?.updateEnhancedDevicesInstance();

        if (this._isClientReady)
            this._shell?.setDevices(supportedDevices);
    }

    destroy() {
        if (this._sigintId) {
            GLib.Source.remove(this._sigintId);
            this._sigintId = 0;
        }

        if (this._sigtermId) {
            GLib.Source.remove(this._sigtermId);
            this._sigtermId = 0;
        }

        if (this._bgSettingsId && this.settings) {
            this.settings.disconnect(this._bgSettingsId);
            this._bgSettingsId = 0;
        }

        if (this._isBackgroundHeld) {
            this.release();
            this._isBackgroundHeld = false;
        }

        this._shell?.destroy();
        this._shell = null;

        this._themeManager?.destroy();
        this._themeManager = null;

        this._client?.destroy();
        this._client = null;

        this._dbusService?.destroy();
        this._dbusService = null;

        this._deviceManager?.destroy();
        this._deviceManager = null;

        this._compDevices.clear();

        this.settings = null;
    }
});
