'use strict';
import Gtk from 'gi://Gtk';
import Pango from 'gi://Pango';

function titleLabel(text) {
    return new Gtk.Label({
        label: text,
        xalign: 0,
        wrap: true,
        lines: 2,
        ellipsize: Pango.EllipsizeMode.END,
        css_classes: ['nx-card-title'],
    });
}

function subtitleLabel() {
    return new Gtk.Label({
        xalign: 0,
        ellipsize: Pango.EllipsizeMode.END,
        visible: false,
        css_classes: ['nx-card-sub'],
    });
}

function subtitleSetter(label) {
    return text => {
        label.label = text ?? '';
        label.visible = label.label !== '';
    };
}

export function makeTile({title, iconName, onActivate}) {
    const subtitle = subtitleLabel();

    const content = new Gtk.Box({orientation: Gtk.Orientation.VERTICAL, spacing: 2});
    content.append(titleLabel(title));
    content.append(subtitle);
    content.append(new Gtk.Box({vexpand: true}));
    content.append(new Gtk.Image({
        icon_name: iconName,
        pixel_size: 20,
        halign: Gtk.Align.START,
        margin_top: 10,
    }));

    const button = new Gtk.Button({child: content, css_classes: ['nx-tile']});
    button.connect('clicked', onActivate);

    return {widget: button, setSubtitle: subtitleSetter(subtitle)};
}

export function makeRowTile({title, onActivate}) {
    const subtitle = subtitleLabel();

    const text = new Gtk.Box({
        orientation: Gtk.Orientation.VERTICAL,
        spacing: 2,
        hexpand: true,
        valign: Gtk.Align.CENTER,
    });
    text.append(titleLabel(title));
    text.append(subtitle);

    const content = new Gtk.Box({spacing: 12});
    content.append(text);
    content.append(new Gtk.Image({
        icon_name: 'nx-chevron-symbolic',
        pixel_size: 16,
        css_classes: ['nx-dim'],
    }));

    const button = new Gtk.Button({child: content, css_classes: ['nx-tile', 'nx-tile-row']});
    button.connect('clicked', onActivate);

    return {widget: button, setSubtitle: subtitleSetter(subtitle)};
}

export function attachInTwoColumns(grid, widgets) {
    widgets.forEach((widget, position) => {
        const isLoneLast = position === widgets.length - 1 && widgets.length % 2 === 1;
        grid.attach(widget, position % 2, Math.floor(position / 2), isLoneLast ? 2 : 1, 1);
    });
}
