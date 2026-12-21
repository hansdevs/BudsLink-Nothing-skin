'use strict';
import Adw from 'gi://Adw';
import Gtk from 'gi://Gtk';

function decorationLayoutWithoutIcon() {
    const layout = Gtk.Settings.get_default()?.gtk_decoration_layout ?? ':close';

    return layout
        .split(':')
        .map(side => side.split(',').filter(button => button !== 'icon').join(','))
        .join(':');
}

export function makeHeaderBar(title) {
    const headerBar = new Adw.HeaderBar({
        show_title: false,
        decoration_layout: decorationLayoutWithoutIcon(),
    });
    headerBar.pack_start(new Gtk.Label({label: title, css_classes: ['nx-title']}));

    return headerBar;
}
