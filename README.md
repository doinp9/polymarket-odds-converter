# Polymarket Odds Converter

Browser extension that converts Polymarket's cent-based prices into the odds formats you actually trade in: **decimal**, **American**, or **fractional**.

Works everywhere cents appear on Polymarket — order widget, market list outcome buttons, spread/totals buttons, market detail pages.

![screenshot](docs/screenshot.png)

## Features

- **Four modes**, switchable from the popup, persisted across reloads:
  - Off
  - Decimal (e.g. `64¢ (1.563)`)
  - American (e.g. `64¢ (-178)`)
  - Fractional, UK bookmaker ladder (e.g. `64¢ (4/7)`)
- **Configurable decimal precision** — 2 or 3 places
- **Fractional uses the standard UK SP ladder** (~95 entries from 1/1000 to 1000/1) instead of raw GCD reduction (which produces unwieldy fractions like `9/16` or `63/37`)
- **Inline rendering directly under each cent value** — no overlays, no hover, no clicks needed
- **Performance** — `TreeWalker` over text nodes (not `querySelectorAll("*")`) + `MutationObserver` + 2s polling safety net
- **False-positive guards** — excludes fee, P&L, cashback, bonus, and payout contexts so amounts in cents that aren't market prices don't get converted
- **Cross-browser** — Chrome, Edge, Brave, Opera, Firefox 115+
- **No tracking, no network calls, no external dependencies** — only `storage` permission, used to save your selected mode

## Install

### Chrome / Edge / Brave / Opera

1. Download a release zip (or clone this repo) to a permanent folder.
2. Open `chrome://extensions/`.
3. Toggle **Developer mode** (top-right).
4. Click **Load unpacked**, select the extension folder.

### Firefox (temporary install)

1. Open `about:debugging#/runtime/this-firefox`.
2. Click **Load Temporary Add-on**.
3. Select `manifest.json` inside the extension folder.

For a permanent Firefox install, the extension needs to be signed via AMO or self-distributed with `web-ext sign`.

## Usage

Click the extension icon in your toolbar to open the popup:

- Pick a mode (**Off / Decimal / American / Fractional**)
- If Decimal is selected, pick precision (**2** or **3** decimals)

Changes apply live across all open Polymarket tabs without reload.

## Conversion math

Let `c` = cents, `p = c/100` = implied probability.

| Format | Formula | Example: 64¢ |
|--------|---------|--------------|
| Decimal | `100 / c` | `1.563` |
| American (favorite, p ≥ 0.5) | `−round(100 · p / (1 − p))` | `−178` |
| American (underdog, p < 0.5) | `+round(100 · (1 − p) / p)` | n/a here |
| Fractional | Closest entry in UK SP ladder by decimal distance | `4/7` |

## File layout

```
manifest.json       MV3 manifest, Chrome + Firefox compat
odds.js             Shared conversion logic
content.js          DOM scan, badge injection, settings sync
styles.css          Badge styling (Polymarket-blue pill)
popup.html          Settings UI markup + inline CSS
popup.js            Settings UI logic
icons/              16/48/128 PNG + source SVG
```

## License

MIT — see [LICENSE](LICENSE).

## Acknowledgments

Inspired by [`damiantrading94x/polymarket-odds-converter`](https://github.com/damiantrading94x/polymarket-odds-converter), whose decimal-only converter originated the cent-detection + badge-injection pattern this extension builds on.
