'use strict';
import PangoCairo from 'gi://PangoCairo';

import {extractResource} from './resourceFile.js';

const FONTS = [
    '/io/github/maniacx/BudsLink/skin/fonts/RobotoSerif.ttf',
];

export function registerFonts() {
    const fontMap = PangoCairo.FontMap.get_default();

    for (const font of FONTS) {
        try {
            fontMap.add_font_file(extractResource(font));
        } catch (e) {
            console.warn(`Nothing skin: ${font} not loaded: ${e.message}`);
        }
    }
}
