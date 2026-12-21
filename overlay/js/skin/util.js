'use strict';

export function removeChildren(container) {
    let child;
    while ((child = container.get_first_child()))
        container.remove(child);
}

export function toggleClass(widget, name, on) {
    if (on)
        widget.add_css_class(name);
    else
        widget.remove_css_class(name);
}
