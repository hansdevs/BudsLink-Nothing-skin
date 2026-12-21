# BudsLink Nothing skin

A skin for the [BudsLink](https://github.com/maniacx/BudsLink) Flatpak that makes it look like the Nothing X app. Light and dark follow the system.

The interface is a recreation of Nothing X, Nothing's own phone app, written in JavaScript on top of BudsLink. I wanted my headphones to feel like they belong with my laptop, as if the two were parts of one ecosystem. This project has no connection to Nothing.

<p align="center">
  <img src="screenshots/window-light.png" width="42%" alt="The skinned app in light mode, headphones not connected">
  &nbsp;
  <img src="screenshots/window-dark.png" width="42%" alt="The skinned app in dark mode, headphones not connected">
</p>

## Built for one machine

I made this for my own laptop and headphones. It has only been run on the setup below, and two of its files are edited copies of files from one BudsLink release, so treat it as a starting point for anything else.

| Part | Used here |
|---|---|
| Laptop | Framework 13 Pro, AMD Ryzen AI 9 HX 370 |
| Screens | Built-in 2880x1920 panel at 170 %, or two 1080p monitors at 100 % |
| System | Fedora Linux 44, KDE Plasma Desktop Edition |
| Desktop | Plasma 6.8.4 on Wayland |
| BudsLink | 0.2.2 from Flathub, on the GNOME Platform 50 runtime |
| Devices | Nothing Headphone (1), AirPods Max, AirPods Pro |

<p align="center">
  <img src="screenshots/desktop-light.jpg" width="49%" alt="Whole desktop in light mode with the app open">
  <img src="screenshots/desktop-dark.jpg" width="49%" alt="Whole desktop in dark mode with the app open">
</p>

The panel, its icons and the wallpaper in these two screenshots are my own Plasma theme. They are not in this repository, and the skin does not need them.

What is tied to this setup:

- `overlay/js/app.js` and `overlay/js/lib/themeManager.js` replace files from BudsLink 0.2.2. Another release may not start with them. `install.sh` prints a note when the installed version differs.
- Only Nothing Headphone (1), AirPods Max and AirPods Pro have a product photo. Every other device shows its icon.
- The Nothing pages were built around Headphone (1). Nothing earbuds get the same pages and have not been tried.
- Titles use the bundled Roboto Serif. Other text uses the system's GTK font, so spacing can differ on another desktop.
- `tools/shot.sh` needs `kwin_wayland`, which comes with Plasma.

## Pages

<p align="center">
  <img src="screenshots/home-dark.png" width="24%" alt="Home page, dark">
  <img src="screenshots/equalizer-dark.png" width="24%" alt="Equalizer, dark">
  <img src="screenshots/controls-dark.png" width="24%" alt="Controls, dark">
  <img src="screenshots/settings-dark.png" width="24%" alt="Device settings, dark">
</p>
<p align="center">
  <img src="screenshots/home-light.png" width="24%" alt="Home page, light">
  <img src="screenshots/equalizer-light.png" width="24%" alt="Equalizer, light">
  <img src="screenshots/controls-light.png" width="24%" alt="Controls, light">
  <img src="screenshots/settings-light.png" width="24%" alt="Device settings, light">
</p>

Home, Equalizer, Controls and Device settings, in dark and light. These eight pictures come from the demo, which uses made-up device data. The screenshots above them are the real app.

- One page per paired device. Round buttons at the top switch between them when there is more than one.
- A device that is off shows its photo faded and a Connect button.
- Photo, name and battery sit at the top of a connected device's page.
- Noise control is a row of round buttons with the level as a bar underneath.
- Nothing devices get tiles for Bass Enhancement, Equalizer, Controls, Device settings and About. They open inside the same window.
- Other brands keep BudsLink's own settings window, in the new colours.
- Dark Mode in the app menu forces light or dark. Accent Color on System Default gives black and white; a picked colour replaces it.

## Install

Needs the BudsLink Flatpak, `bash` and `rsync`.

```sh
./install.sh
```

Copies `overlay/` into BudsLink's data folder, sets one Flatpak override so the app reads its interface files from there first, and restarts BudsLink. Nothing inside the Flatpak is changed.

```sh
./uninstall.sh
```

Removes the override and the copied files. BudsLink is back to stock.

## Demo

```sh
tools/demo.sh multi
```

Opens a copy of the app with made-up devices. It runs beside the real BudsLink, talks to no Bluetooth device and saves nothing.

| Variant | Shows |
|---|---|
| `nothing` | One Nothing Headphone (1), connected. The default. |
| `multi` | Three devices, one of them off |
| `apple` | AirPods Max and AirPods Pro |
| `off` | The headphone, not connected |
| `waiting` | The headphone, connected but not reporting yet |
| `empty` | No paired devices |

## Screenshots

```sh
tools/shot.sh screenshots/home-dark.png nothing "" dark 384x940
DEMO_SET='{"eq-preset":5}' \
    tools/shot.sh screenshots/equalizer-light.png nothing equalizer light 384x940
```

Draws the demo on a hidden KWin display and saves the window as a PNG. The pictures under Pages were made this way. Run it without arguments for the list of variants, pages and options.

## How it works

GLib can replace an app's bundled resources with files from a folder (`G_RESOURCE_OVERLAYS`). `install.sh` points BudsLink at a copy of `overlay/`, so every file there is loaded in place of the one in the Flatpak, and files that exist only there are added.

```
overlay/
  stylesheet.css          imports the files in skin/css
  js/app.js               BudsLink's file with the window rebuilt
  js/lib/themeManager.js  BudsLink's file; hands the accent to the stylesheet
  js/skin/                the new interface
    nothing/              tiles and pages for Nothing devices
    demo/                 demo devices and the screenshot hook
  skin/css/               palette, type, window, devices, equalizer, stock widgets
  skin/photos/            product photos
  skin/fonts/             Roboto Serif
  skin/icons/             six extra icons
assets-src/               the photos as downloaded
screenshots/              pictures used on this page
tools/                    cutout.py, demo.sh, shot.sh
```

The settings pages for Nothing devices write to the same saved entry (`nothing-buds-list`) that BudsLink's device code watches. BudsLink's own code still does the talking to the headphones.

## Adding a photo

Needs Python 3 with Pillow, NumPy and SciPy.

```sh
tools/cutout.py source.jpg overlay/skin/photos/name.png \
    --backdrop 255 --frame 0 --tol 3 --shrink 1 --size 900
```

Cuts the product out of a plain backdrop. Then add an entry to `PHOTOS` in `overlay/js/skin/photos.js` and run `./install.sh`. A source that is already transparent only needs `--trim-only`.

The three photos here were made with:

```sh
ffmpeg -i assets-src/headphone1-source.avif headphone1.png
tools/cutout.py headphone1.png overlay/skin/photos/headphone1.png \
    --backdrop 239 --frame 50 --tol 5 --shrink 2 --size 1100
tools/cutout.py assets-src/airpods-max-source.jpg overlay/skin/photos/airpods-max.png \
    --backdrop 255 --frame 0 --tol 3 --shrink 1 --size 900
tools/cutout.py assets-src/airpods-pro-source.png overlay/skin/photos/airpods-pro.png \
    --trim-only --size 900
```

## Notes

- A BudsLink update from Flathub replaces the stock files but not these. If the window looks wrong after an update, run `./uninstall.sh`.
- The connected pages have been checked with the demo's data, not yet with the headphones switched on.
- The Controls page matches a saved control by its button as well as its gesture. BudsLink's own window matches by gesture only, so on Headphone (1) the roller's press-and-hold and the button's press-and-hold edit the same entry there.
- Photos are drawn with Cairo's best filter at the display's own pixel size, so they stay sharp at 100 % scale.

## License

GPL-3.0-or-later, the same as BudsLink, because `overlay/js/app.js` and `overlay/js/lib/themeManager.js` are modified BudsLink files. Roboto Serif is under the SIL Open Font License (`overlay/skin/fonts/RobotoSerif-OFL.txt`). The product photos belong to Nothing and Apple.
