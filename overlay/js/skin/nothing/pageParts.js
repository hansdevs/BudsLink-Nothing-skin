'use strict';
import Adw from 'gi://Adw';
import Gtk from 'gi://Gtk';

import {makeHeaderBar} from '../headerBar.js';

const MAX_CONTENT_WIDTH = 460;

export function pageToolbar(title, content) {
    const toolbar = new Adw.ToolbarView();
    toolbar.add_top_bar(makeHeaderBar(title));
    toolbar.set_content(content);

    return toolbar;
}

export function scrollable(child) {
    return new Gtk.ScrolledWindow({
        hscrollbar_policy: Gtk.PolicyType.NEVER,
        child: new Adw.Clamp({maximum_size: MAX_CONTENT_WIDTH, child}),
    });
}

export function noteLabel(text) {
    return new Gtk.Label({
        label: text,
        xalign: 0,
        wrap: true,
        margin_top: 8,
        margin_start: 6,
        margin_end: 6,
        css_classes: ['nx-note'],
    });
}

export function rowIcon(iconName) {
    return new Gtk.Image({icon_name: iconName, pixel_size: 18});
}

export function singleRowGroup(row, note) {
    const group = new Adw.PreferencesGroup();
    group.add(row);

    if (note)
        group.add(noteLabel(note));

    return group;
}

export function macFromPath(path) {
    const start = path.indexOf('dev_');
    return start === -1 ? '' : path.substring(start + 4).replace(/_/g, ':');
}
