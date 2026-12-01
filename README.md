<p align="center"><img src="build/icon.png" width="88" height="88" alt="SnowScape app logo"></p>

# SnowScape

**Your little winter world.**

![v1.11.1 public beta](https://img.shields.io/badge/v1.11.1-Public%20Beta-7B83AA)
![Windows x64](https://img.shields.io/badge/Platform-Windows%20x64-6486A6)
![Electron, React and TypeScript](https://img.shields.io/badge/Stack-Electron%20%2B%20React%20%2B%20TypeScript-526F82)

[Türkçe](README_TR.md) · [GitHub repository](https://github.com/SenaGunes/SnowScape) · [Release history](CHANGELOG.md) · [Test report](TEST_REPORT.md)

SnowScape brings a pastel winter village to the bottom of your Windows desktop. Watch snow collect on roofs and branches, roll it into a snowman, or decorate the village tree with gifts from Santa’s sleigh. The transparent overlay passes clicks through empty areas so the desktop and taskbar stay usable.

## Features

- **Snow you can shape.** Layered snowfall, irregular drifts, snow that falls from branches and roofs, and autonomous plows that clear dense areas and leave usable piles.
- **Snowmen with personality.** Roll and stack snowballs, then choose facial expressions, outfits, colors, and accessories.
- **A living village.** A square, forest, and railway frame animated wildlife, a passing train, and occasional visits from Santa and his sleigh.
- **Gifts and collectibles.** Open surprise gifts, decorate the plaza tree, and unlock persistent rewards across four rarity tiers.
- **Weather and atmosphere.** Local temperature and conditions in the dock, optional ambient sound, and two scene modes. Classic Winter keeps your own snow settings. Live Weather adjusts new snowfall and wind using the forecast.
- **Windows controls.** A compact dock, system tray controls, optional fullscreen auto-pause, and three performance profiles. Settings, snowmen, ornaments, and collection progress are stored locally.
- **First-run welcome.** An optional **19-step interactive guide** teaches real controls in a separate practice session. Practice snowballs, gifts, settings, and rewards do not affect the player's actual save or collection.

## Screenshots

*Captured in SnowScape v1.11.0 Portable for Windows x64 using a separate demo profile.*

![Decorated plaza tree, two snowmen, snowplow, and rabbit in the falling snow](docs/assets/screenshots/01-hero.png)

| Snow and collecting | Village and events | Weather and onboarding |
| --- | --- | --- |
| [![A small snowball aligned above a larger ball after rolling](docs/assets/screenshots/02-snowman-building.png)](docs/assets/screenshots/02-snowman-building.png)<br>**Building a snowman** | [![Snow-covered homes, café and forest with a rabbit and an active plow](docs/assets/screenshots/04-living-village.png)](docs/assets/screenshots/04-living-village.png)<br>**Living village** | [![Helsinki weather details and live temperature in the dock](docs/assets/screenshots/08-live-weather.png)](docs/assets/screenshots/08-live-weather.png)<br>**Live weather** |
| [![Outfit cards beside a snowman in a mauve sweater](docs/assets/screenshots/03-winter-fashion.png)](docs/assets/screenshots/03-winter-fashion.png)<br>**Winter fashion** | [![Santa and two reindeer flying while wrapped gifts fall toward the village](docs/assets/screenshots/05-santa-gifts.png)](docs/assets/screenshots/05-santa-gifts.png)<br>**Santa’s gifts** | [![SnowScape logo and first-run welcome card](docs/assets/screenshots/09-welcome.png)](docs/assets/screenshots/09-welcome.png)<br>**First launch** |
| [![Unlocked winter collection cards beside a customized snowman](docs/assets/screenshots/07-collection.png)](docs/assets/screenshots/07-collection.png)<br>**Winter collection** | [![Fully decorated and illuminated plaza fir between two snowmen](docs/assets/screenshots/06-christmas-tree.png)](docs/assets/screenshots/06-christmas-tree.png)<br>**Decorated plaza tree** | [![Snowball growth tutorial with the highlighted practice snowball](docs/assets/screenshots/10-interactive-guide.png)](docs/assets/screenshots/10-interactive-guide.png)<br>**Interactive guide** |

Weather data in the screenshot is provided by [Open-Meteo](https://open-meteo.com/).

## Demo video

*The footage was recorded in v1.11.0. The closing card identifies v1.11.1.*

[![Animated trailer preview showing SnowScape’s winter village, snowman customization, and Santa’s sleigh](docs/assets/demo/snowscape-v1.11.1-trailer-preview.gif)](docs/assets/demo/snowscape-v1.11.1-trailer.mp4)

[Watch or download the 30-second trailer (1080p MP4)](docs/assets/demo/snowscape-v1.11.1-trailer.mp4) · [Thumbnail](docs/assets/demo/trailer-thumbnail.png) · [Production notes](docs/assets/demo/production-report.md)

## Download and install

**SnowScape v1.11.1 Public Beta** is available for Windows x64. [Release notes](https://github.com/SenaGunes/SnowScape/releases/tag/v1.11.1) · [SHA-256 checksums](https://github.com/SenaGunes/SnowScape/releases/download/v1.11.1/SHA256SUMS.txt)

| Package | How to run |
| --- | --- |
| [**Setup**](https://github.com/SenaGunes/SnowScape/releases/download/v1.11.1/SnowScape-Setup-1.11.1-x64.exe) | Open the downloaded EXE and follow the installation wizard. |
| [**Portable**](https://github.com/SenaGunes/SnowScape/releases/download/v1.11.1/SnowScape-Portable-1.11.1-x64.exe) | Run the downloaded EXE directly. Settings and progress still use the Windows user profile. |

Both executables are unsigned. A source build places the packages in `release/`. [Setup and usage guide in Turkish](KULLANIM.md)

## How to play

The current app interface is in Turkish. These are the labels you’ll see.

| To… | Do this |
| --- | --- |
| Try the guide | Choose **Kış dünyasını keşfet** on first launch. Replay it under **Ayarlar → Sistem → Yardım ve Kullanım Rehberi**. |
| Build a snowman | Click **+ Kar Topu** or scoop from the snowbank. Drag a ball across the snow to grow it, then drop it on another ball. Click the snowman to customize it. Right-click a loose ball to remove it and return its snow to the ground. |
| Interact with the village | Click or gently drag a tree to shake off snow. Click a roof to release its snow. Open a landed gift, select an ornament in **Ağaç süsleri**, then click a marked branch or drag the ornament onto it. |
| Use rewards | Open **Kış koleksiyonu** and select an unlocked item. Select it again to unequip it. |
| Change weather or performance | Click the temperature to choose a city with an optional district, or explicitly request Windows location. Set performance under **Ayarlar → Sistem**. Use the dock or tray to pause. |

## Technology and architecture

Electron and TypeScript provide the Windows shell. React and Vite power the UI, Canvas 2D renders the scene, Matter.js handles snowball physics, and the Web Audio API provides optional sound. Electron Builder produces the NSIS Setup and Portable executables.

| Layer | Responsibility |
| --- | --- |
| [Electron main and preload](electron/) | Transparent desktop window, click-through, system tray, IPC, local saves and weather service |
| [React UI](src/components/) | Dock, settings, customization, collections and the first-run guide |
| [Canvas simulation](src/engine/) | Snow, collisions, plows, lighting, terrain and animated village |
| [Shared modules](shared/) | Data types, reward rules, performance profiles and guide steps |

## Build and test from source

Use Windows x64 and Node.js 22.13 or later. The fullscreen detector uses the Windows .NET Framework C# compiler. Run these commands from the repository root. Stop the dev session before running the remaining commands.

```powershell
npm ci
npm run dev
```

```powershell
npm run typecheck
npm test
npm run test:weather
npm run build
node tests/windows-smoke.mjs

# Build the Windows x64 Setup and Portable packages
npm run dist
```

## Performance and validation

**39 automated tests passed** for v1.11.1. The Low profile targets 30 FPS. Balanced targets 60 FPS with standard effects. High targets 60 FPS with denser snow and effects. The table below shows historical v1.11.0 benchmarks.

| Portable test, median FPS | v1.10.1 | v1.11.0 |
| --- | ---: | ---: |
| Fixed scene | 55.5 | 55.5 |
| Animated scene | 43.7 | 39.7 |
| Animated scene, reverse run order | 51.3 | 36.2 |

The fixed-scene test used Windows 10 x64 (build 19045), a 1853 × 1080 work area, and the Balanced profile with the guide closed, matched snowfall settings, and plows and the living world disabled. Results are medians of four samples. The animated scene ran slower in both v1.11.0 comparisons. The cause remains unconfirmed. [Test conditions and results in Turkish](TEST_REPORT.md)

## Known limitations

- Validation covers Windows 10 x64. Windows 11 compatibility remains unverified.
- Full installation, upgrade, and removal with the v1.11.1 Setup remain untested.
- Manual weather selection and offline fallback were verified. Windows location returned `NoData` on the test machine, so a successful automatic fix with real coordinates remains unverified.
- The active village can run below the 60 FPS target.

## Planned work

Publish beta downloads and media, verify Setup and Windows 11 on clean machines, investigate animated-scene performance, and test automatic location on more devices.

## Developer, license and credits

Developed by **Sena Gunes**. [GitHub profile](https://github.com/SenaGunes)

SnowScape source code is covered by the [MIT License](LICENSE.txt). Weather data by [Open-Meteo](https://open-meteo.com/) is provided under CC BY 4.0 and adapted to the app’s labels and scene effects. The free API endpoint is for non-commercial use. Place data uses GeoNames. [Open-Meteo data license](https://open-meteo.com/en/licence) · [API terms](https://open-meteo.com/en/terms) · [Third-party notices and GeoNames attribution](THIRD_PARTY_NOTICES.md)
