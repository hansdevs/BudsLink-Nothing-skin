'use strict';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';

const CACHE_FOLDER = 'nothing-skin';

export function extractResource(resourcePath) {
    const bytes = Gio.resources_lookup_data(resourcePath, Gio.ResourceLookupFlags.NONE);
    const checksum = GLib.compute_checksum_for_bytes(GLib.ChecksumType.SHA1, bytes);
    const name = `${checksum.slice(0, 16)}-${GLib.path_get_basename(resourcePath)}`;

    const folder = GLib.build_filenamev([GLib.get_user_cache_dir(), CACHE_FOLDER]);
    GLib.mkdir_with_parents(folder, 0o755);

    const path = GLib.build_filenamev([folder, name]);
    if (!GLib.file_test(path, GLib.FileTest.EXISTS)) {
        Gio.File.new_for_path(path).replace_contents(
            bytes.toArray(), null, false, Gio.FileCreateFlags.REPLACE_DESTINATION, null);
    }

    return path;
}
