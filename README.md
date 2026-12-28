# IRIS

**A color & accessibility studio that runs entirely in your browser.**

Drop in an image and IRIS pulls out a usable palette, shows how it looks with four kinds of color-vision deficiency, checks every pair against WCAG 2.1 contrast rules, and exports ready-to-ship design tokens. Nothing is uploaded; all the pixel work happens on a canvas on your device.

**Live demo:** [nastycoder-prog.github.io/iris-studio](https://nastycoder-prog.github.io/iris-studio/)

![IRIS landing page](docs/screenshot-home.png)

![IRIS with the sample poster loaded](docs/screenshot-sample.png)

## What it does

1. **Image → palette.** Load a PNG, JPG, WebP, GIF, AVIF or SVG (file picker, drag-and-drop, or paste from the clipboard), or hit **Try a sample**. IRIS samples the image on a canvas and runs a median-cut quantizer to find 5, 6 or 8 colors. Swatches are ordered by how much of the image they cover and clicking one copies its hex. Use the pencil on any swatch to edit its color, move it left or right in the palette, or remove it, or **+ Add color** to append a custom color (up to 8 total). The **Sort** buttons reorder the palette by image coverage, hue (neutrals last) or lightness in one click, and each sort is a normal undoable palette change. Every palette change (edits, adds, removals, moves, imports, new images) is recorded in a 30-step history — undo and redo with the **Undo** / **Redo** buttons or `Ctrl/⌘+Z` and `Ctrl/⌘+Shift+Z`.
2. **Swatch locking.** Lock the colors you want to keep — a brand color, a favorite accent — and re-extracting (changing the palette size or loading another image) preserves those exact hexes while filling the remaining slots from the new pixels.
3. **Eyedropper.** Toggle the eyedropper and click anywhere on the image to sample that pixel’s true color (with a live loupe preview) and append it to the palette.
4. **Color-vision simulation.** See the image — and each palette swatch — through protanopia, deuteranopia, tritanopia and achromatopsia. Simulation happens in linear RGB with Machado-style matrices, not a simple hue rotation.
5. **Contrast checker.** Pick a text color and a background color from the palette, with the color wells or by typing hex. You get the exact WCAG 2.1 ratio plus AA / AAA pass badges for body text and large text. Swapping colors or picking "best text for background" is one click, and **Copy summary** puts a one-line, WCAG-labelled ratio on your clipboard for a ticket or PR. The **palette contrast matrix** shows every color pair at once, and when a pair fails, IRIS suggests the **closest passing shades** (same hue, nudged in lightness) for the text or the background with one-click apply.
6. **Palette preview on a mockup.** See the palette applied to a small landing-page mockup, with roles assigned automatically (surface, ink, accent, highlight) and a light/dark surface toggle. Click a role to copy its hex.
7. **Exports.** Copy or download the palette as CSS custom properties, Tailwind v4 `@theme` tokens, SCSS variables, Android `colors.xml` resources, a Swift `UIColor` extension, a plain-text swatch list, a JSON document with hex, RGB, HSL and population validated against [`schema.json`](schema.json), a W3C Design Tokens (DTCG) file that bundles the flat palette with every ramp, or the 11-step ramp CSS. There is also a one-click **SVG palette card** download for sharing, and **Import JSON** loads an exported palette document (or a plain array of hex strings) back into the studio.
8. **Color-vision audit.** Every pair of palette colors is scored with CIEDE2000 (ΔE00) under normal vision and through all four color-vision simulations. The audit panel ranks pairs from most to least alike, shows each pair as it looks under its worst scenario, and flags anything below ΔE00 12. Each flagged pair gets a **nudge**: the closest HSL-lightness shift that brings the pair to ΔE00 20 without creating a new clash with the rest of the palette. Clicking a nudge edits the swatch (so Undo steps back), with a scorecard per vision type up top.
9. **Tints and shades.** Pick any swatch and get an 11-step OKLCH ramp from 50 (tint) to 950 (shade). Hue is preserved, lightness follows a fixed scale, and chroma eases toward the sRGB gamut at both ends. Click a step to copy its hex, preview a 200 → 500 → 800 gradient and copy its CSS, or export every ramp at once from the **Ramps** tab in Export (`--iris-1-50` … `--iris-1-950`).
10. **Saved palettes.** Save the current palette (with its name) into a small local library stored in `localStorage`. Click a saved palette to load it even without an image, or delete it. Nothing leaves the browser.
11. **Share links.** The palette name, palette, active vision mode and contrast pair are encoded into the URL hash (`#p=…`). Open the link and the palette comes back — the image itself never leaves your machine.
12. **Installable & offline.** A web app manifest and a small service worker make production builds installable as a standalone app. The app shell, fonts, styles and scripts are cached after the first visit, so IRIS opens and works without a network connection; navigations go network-first with the cached shell as fallback, so a new deploy is picked up on the next online load.

## Why

Roughly 1 in 12 men and 1 in 200 women have some form of color-vision deficiency, and WCAG contrast failures are one of the most common accessibility bugs on the web. Designers usually pick palettes in a tool that shows them the image the way _they_ see it, then check contrast later in a different tab. IRIS puts palette extraction, deficient-vision previews and contrast checks on one screen, so palette choices are accessible from the start instead of patched at the end.

## Run it locally

You need Node 22+ (or Bun) and a modern browser.

```bash
bun install
bun run dev        # http://localhost:5173
```

No Bun? `npm install && npm run dev` works too.

```bash
bun run test       # 159 unit tests (vitest)
bun run lint       # oxlint
bun run build      # type-check + production build into dist/
bun run preview    # serve the production build
```

## How it works

| Piece | Where | Notes |
| --- | --- | --- |
| Color math | `src/lib/color.ts` | hex ↔ RGB ↔ HSL, relative luminance, text-color helper |
| Median-cut quantizer | `src/lib/palette.ts` | buckets pixels in 5-bit RGB space, splits the widest bucket, averages clusters, reports coverage; locked hexes pull nearby pixels first |
| Vision simulation | `src/lib/colorblind.ts` | sRGB → linear RGB, Machado et al. (2009) severity-1.0 matrices, gamma re-encode |
| WCAG contrast | `src/lib/contrast.ts` | luminance ratio, AA/AAA thresholds, and closest passing shades found by scanning HSL lightness at fixed hue/saturation |
| Color difference | `src/lib/deltae.ts` | sRGB → CIELAB (D65) and CIEDE2000 (Sharma, Wu & Dalal 2005), tested against published reference pairs |
| Vision audit | `src/lib/audit.ts` | scores every palette pair in normal vision and the four simulations; grades pairs at ΔE00 5 / 12 / 25; finds same-hue lightness nudges that clear the threshold without new clashes |
| Mockup roles | `src/lib/mockup.ts` | assigns palette colors to surface, ink, accent and highlight roles and derives tinted surfaces/lines |
| Pixel picking | `src/lib/pick.ts` | maps pointer coordinates onto original image pixels for the eyedropper |
| Exports | `src/lib/export.ts` | CSS variables, Tailwind `@theme`, SCSS, Android XML, Swift, plain-text list, schema-shaped JSON, standalone SVG card, per-swatch 11-step ramp CSS, W3C Design Tokens JSON |
| Tints & shades | `src/lib/ramp.ts` | sRGB ↔ OKLCH (Ottosson's OKLab), largest in-gamut chroma by bisection, fixed hue with chroma eased toward the gamut at both ends |
| Share state | `src/lib/share.ts` | compact JSON → base64url in the URL hash, validated on read |
| Palette import | `src/lib/import.ts` | parses exported JSON documents or hex arrays, validates, deduplicates and caps at 8 colors |
| Saved palettes | `src/lib/library.ts` | validates and stores up to 12 named palettes in `localStorage` |
| Palette history | `src/lib/history.ts` | bounded 30-step undo/redo stack with no-op detection |
| Image loading | `src/lib/image.ts` | caps huge images, handles blob URLs and SVGs, rejects non-images |
| Offline | `public/sw.js`, `public/manifest.webmanifest` | cache-first hashed assets, network-first navigations with cached `index.html` fallback, cache cleanup on activate |
| UI | `src/components/` + `src/App.tsx` | React 19 + TypeScript, hand-written CSS in `src/index.css` |

**Stack:** Bun, Vite 8, React 19, TypeScript 7, Vitest 5, oxlint, self-hosted fonts (Fraunces, Instrument Sans, JetBrains Mono via Fontsource). No UI framework, no analytics, no backend.

## Exports

- **CSS** — `:root { --iris-1: #283e8e; … }`
- **Tailwind v4** — `@theme { --color-iris-1: #283e8e; … }`
- **Ramps** — `:root { --iris-1-50: #f5f6ff; … --iris-1-950: #1c1a3a; }` (11 OKLCH steps per swatch)
- **Design Tokens** — `iris.tokens.json` following the W3C Design Tokens format (`$type: "color"`, `$value`, `$description`), with `color.iris-1` … `color.iris-n` plus `color.ramps.iris-1.50` … `950`
- **SCSS** — `$iris-1: #283e8e; …`
- **Android** — `<color name="iris_1">#FF283E8E</color>` in `res/values/colors.xml`
- **Swift** — `extension UIColor { static let iris1 = UIColor(red: …) }`
- **SVG card** — download a poster-style swatch sheet with hex codes and coverage
- **JSON** — matches [`schema.json`](schema.json):

```json
{
  "version": 1,
  "name": "IRIS palette",
  "colors": [
    {
      "name": "iris-1",
      "hex": "#283e8e",
      "rgb": { "r": 40, "g": 62, "b": 142 },
      "hsl": { "h": 227, "s": 56, "l": 36 },
      "population": 0.2512
    }
  ],
  "contrast": { "foreground": "#141414", "background": "#f4f1e8", "ratio": 16.31 }
}
```

## Privacy

There is no server. Images are read locally into a canvas; the browser never sends them anywhere. Share links contain only hex codes plus the active view, so they are safe to paste. There is no account system, tracking or third-party script.

## Deploying

The output is a static site in `dist/`. This repo already deploys to GitHub Pages on every push to `main` via `.github/workflows/deploy.yml` (`BASE_PATH=/iris-studio/`).

- **Vercel:** import the GitHub repo, framework preset **Vite**, build `bun run build`, output `dist`.
- **Cloudflare Pages:** build command `bun run build`, output directory `dist`, add `NODE_VERSION=22`.
- **Netlify:** build `bun run build`, publish `dist`.
- Or any static host: run `bun run build` and upload `dist/`.

## Project structure

```
src/
  App.tsx            state orchestration, paste/drop handlers, hash sync
  components/        Header, ImageDropzone, ImageStage, PalettePanel,
                     ContrastChecker, ContrastMatrix, VisionAudit, RampPanel,
                     MockupPreview, ExportPanel, About, Footer, Toast, IrisMark
  lib/               color, palette, colorblind, contrast, deltae, audit, ramp,
                     mockup, export, share, import, library, history, image,
                     pick, clipboard (+ tests)
  index.css          the whole design system
public/              sample poster, favicon, web app manifest, service worker
schema.json          JSON Schema for the JSON export
docs/                README screenshots
```

## AI-use disclosure

I used an AI coding assistant (opencode, running DeepSeek V4.1 Flash) as a pair programmer to help scaffold the project, write code and tests, and draft this README. The project idea, design direction, feature choices, testing, and the zine are my own. Every AI-assisted change was reviewed and verified locally with the test suite and a production build before it was committed.

## License

MIT — see [LICENSE](LICENSE).
