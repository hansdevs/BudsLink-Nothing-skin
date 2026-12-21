#!/usr/bin/env python3
import argparse

import numpy as np
from PIL import Image
from scipy import ndimage as ndi

EDGE_SMOOTHING_SIGMA = 2.0
EDGE_FEATHER_SIGMA = 1.0
TRIM_PADDING = 24


def parse_arguments():
    parser = argparse.ArgumentParser(
        description='Cut a product photo out of its flat backdrop and save it '
                    'as a transparent PNG, trimmed to the product.')
    parser.add_argument('source')
    parser.add_argument('out')
    parser.add_argument('--size', type=int, default=1100,
                        help='longest side of the result in pixels')
    parser.add_argument('--backdrop', type=int, default=239,
                        help='grey level of the backdrop, 0 to 255')
    parser.add_argument('--frame', type=int, default=50,
                        help='width of a border to crop off first')
    parser.add_argument('--tol', type=int, default=5,
                        help='how far from the backdrop level still counts as backdrop')
    parser.add_argument('--shrink', type=int, default=2,
                        help='pixels to pull the edge in, to drop a backdrop-coloured rim')
    parser.add_argument('--trim-only', action='store_true',
                        help='the source is already transparent: only trim and resize')
    return parser.parse_args()


def load_rgb(source, frame):
    rgb = np.asarray(Image.open(source).convert('RGB')).astype(np.float32)
    return rgb[frame:-frame, frame:-frame] if frame else rgb


def backdrop_connected_to_border(rgb, backdrop_level, tolerance):
    near_backdrop = np.abs(rgb - backdrop_level).max(axis=2) <= tolerance
    regions, _ = ndi.label(near_backdrop)
    border_regions = np.unique(np.concatenate(
        [regions[0], regions[-1], regions[:, 0], regions[:, -1]]))
    return np.isin(regions, border_regions[border_regions != 0])


def product_mask(backdrop, shrink):
    smoothed = ndi.gaussian_filter((~backdrop).astype(np.float32), EDGE_SMOOTHING_SIGMA)
    mask = smoothed > 0.5
    return ndi.binary_erosion(mask, iterations=shrink) if shrink else mask


def feathered_alpha(mask):
    blurred = ndi.gaussian_filter(mask.astype(np.float32), EDGE_FEATHER_SIGMA)
    return np.clip((blurred - 0.15) / 0.7, 0, 1)


def remove_backdrop_tint(rgb, alpha, backdrop_level):
    edge = (alpha > 0) & (alpha < 1)
    opacity = np.maximum(alpha, 1e-3)[..., None]
    untinted = (rgb - (1 - alpha[..., None]) * backdrop_level) / opacity
    rgb[edge] = np.clip(untinted[edge], 0, 255)
    return rgb


def cut_out(source, backdrop_level, frame, tolerance, shrink):
    rgb = load_rgb(source, frame)
    backdrop = backdrop_connected_to_border(rgb, backdrop_level, tolerance)
    alpha = feathered_alpha(product_mask(backdrop, shrink))
    rgb = remove_backdrop_tint(rgb, alpha, backdrop_level)
    return Image.fromarray(np.dstack([rgb, alpha * 255]).astype(np.uint8), 'RGBA')


def trim_to_product(image):
    left, top, right, bottom = image.getbbox()
    return image.crop((
        max(left - TRIM_PADDING, 0),
        max(top - TRIM_PADDING, 0),
        min(right + TRIM_PADDING, image.width),
        min(bottom + TRIM_PADDING, image.height),
    ))


def fit_within(image, size):
    scale = min(size / max(image.size), 1.0)
    if scale == 1.0:
        return image
    return image.resize(
        (round(image.width * scale), round(image.height * scale)), Image.LANCZOS)


def main():
    args = parse_arguments()

    if args.trim_only:
        image = Image.open(args.source).convert('RGBA')
    else:
        image = cut_out(args.source, args.backdrop, args.frame, args.tol, args.shrink)

    image = fit_within(trim_to_product(image), args.size)
    image.save(args.out, optimize=True)
    print('wrote', args.out, image.size)


if __name__ == '__main__':
    main()
