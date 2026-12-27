<div align="center">
  <h1>ManyTweaks</h1>
  <img width="128" height="128" alt="ManyTweaks logo" src="https://github.com/Zakii360/ManyTweaks/blob/master/src/icons/icon128.png?raw=true" />
  <p>Change how websites look and behave, with settings saved per site.</p>
  <p>
    <a href="https://github.com/Zakii360/ManyTweaks/actions/workflows/build.yml"><img alt="Build" src="https://github.com/Zakii360/ManyTweaks/actions/workflows/build.yml/badge.svg?branch=master"></a>
    <a href="https://img.shields.io/amo/v/manytweaks"><img alt="Firefox Add-ons version" src="https://img.shields.io/amo/v/manytweaks"></a>
    <a href="https://github.com/Zakii360/ManyTweaks/releases"><img alt="Releases" src="https://img.shields.io/github/v/release/Zakii360/ManyTweaks?include_prereleases&label=release"></a>
  </p>
  <p>
    <a href="https://github.com/Zakii360/ManyTweaks/releases">Chrome ZIP</a>
    · <a href="https://addons.mozilla.org/en-US/firefox/addon/manytweaks/">Install in Firefox</a>
  </p>
  <a href="https://www.youtube.com/watch?v=iq5LP6wC_S4"><img src="https://img.youtube.com/vi/iq5LP6wC_S4/hqdefault.jpg" width="640" alt="Watch the ManyTweaks trailer"></a>
</div>

ManyTweaks changes site appearance without changing the site's source. Set fonts, dark or light mode, page width, hidden elements and QuickTweaks, then keep the choices on your device for that site.

Want LinkedIn in dark mode, but every extension that claims to do it ruins the layout? ManyTweaks flips the page and lets you mark the groups of elements that should keep their own colours, so the UI reacts correctly.

Want a different font on a site? Pick one. None of it is redone on every visit: your choices are saved on your computer and applied the moment the page starts loading.

There are also QuickTweaks: one-click switches for things people commonly want gone (Shorts, cookie banners, promoted posts, AI panels, newsletter pop-ups and more), so you rarely have to edit a site by hand.

## What it does

- **Dark or light mode per site.** Auto, dark, or light. Dark mode flips the page, then flips pictures and video back. If a part of a site looks wrong, pick it and choose "keep its own colours". Auto mode samples the page background so already-dark sites are left alone.
- **Fonts.** Family, size, line height, letter spacing, weight. Code and icon fonts are left alone so icons don't turn into boxes.
- **Remove elements.** Click anything to hide it, or pick a whole group of similar items. Undo from the panel.
- **Page options.** Zoom, max width, no animations, flatten sticky headers, underline or highlight links, hide images, allow copy and paste.
- **QuickTweaks.** Ready-made switches, grouped by site, each with a "recommended" set.
- **Save any picture as a clean PNG.** Pick a picture (even one covered by an invisible layer, or on a site that blocks right-click) and it downloads as a PNG: WebP/AVIF/JPEG converted, transparency kept, original size. "Save without flat background" also clears a solid backdrop around a logo or cut-out (only when all four corners agree, so photos are left alone). Also on the right-click menu of any picture: "Save as clean PNG". Pictures from other sites are fetched by the extension, so hotlink-protected CDNs usually still work.
- **Allow right-click anywhere.** Stops sites from cancelling the context menu and gives pictures their pointer events back. Per site, or as the "Always allow right-click" QuickTweak.
- **Saved per site or for everywhere.** A site's settings override your global ones. Everything is stored in `chrome.storage.local`. Nothing leaves your device, and there are no network permissions.

Open the panel with **Alt+Shift+M**, the toolbar button, or the small edge tab (can be turned off).

## Install

### Chrome

Download the Chrome ZIP from [GitHub Releases](https://github.com/Zakii360/ManyTweaks/releases). To publish the current source version, run the [Build workflow](https://github.com/Zakii360/ManyTweaks/actions/workflows/build.yml) manually on `master`. Extract the ZIP, open `chrome://extensions`, enable **Developer mode**, and choose **Load unpacked** on the extracted folder.

### Firefox

[Install from Firefox Add-ons](https://addons.mozilla.org/en-US/firefox/addon/manytweaks/). The [AMO-ready Firefox ZIP](https://github.com/Zakii360/ManyTweaks/releases) is also published for temporary testing and submission.

### Build from source

```sh
npm install
npm run build        # Chrome ZIP in dist/
npm run build:firefox
npm run validate:firefox
```

## Test

```
npm test             # unit tests for the settings and CSS engine
npm run e2e          # loads the extension in Chromium via Playwright
```

The browser tests need `npx playwright install chromium` the first time.

## How it works

`src/shared/engine.js` merges defaults, global and per-site settings and turns them into one stylesheet. `src/content/core.js` applies it at `document_start` through an adopted stylesheet (works on pages with a strict CSP). The panel is a shadow-DOM component, so site styles can't break it.

## Limits

- QuickTweak selectors target live sites that change their markup. They are best-effort and will go stale; if one stops working, use the element picker or open an issue.
- Dark mode is an inversion filter, not a re-theme. It is good on most sites, and the keep-colours groups handle the rest.
- Saving a picture needs the picture to be an image, canvas, video frame, SVG or CSS background. Pictures drawn inside cross-origin iframes or protected video are not reachable. Flat-background removal is a simple edge fill, not AI cut-out.
- Works on http and https pages only (not `chrome://` pages or the Chrome Web Store).

## License

MIT, © 2026 360Digital, Co.

Made with 💖 by Zaki ([Zakii360](https://github.com/Zakii360) on GitHub).


## Firefox / AMO build

The Firefox package is built separately so the Chrome manifest remains unchanged. Use Node.js 20 or later:

```sh
npm test
npm run build:firefox
npm run validate:firefox
```

The AMO upload archive is written to `dist/ManyTweaks-Firefox-1.0.0.zip` (the version follows `src/manifest.json`). It targets Firefox 140+ and declares that no data is collected or transmitted. GitHub Actions publishes this ZIP directly as a Firefox Release asset, not as a nested Actions artifact. Test the archive in Firefox before submitting it. Keep the GUID Gecko add-on ID unchanged after submitting to AMO.
