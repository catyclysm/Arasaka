# ARASAKA // Corporate fan site

An unofficial Cyberpunk 2077 fan site: Arasaka’s corporate site as it might look in 2077, built to the
*Arasaka Corporate Fansite — PRD*. Arasaka and Cyberpunk 2077 are trademarks of CD PROJEKT S.A.; this is
non-commercial fan work, not affiliated with or endorsed by CD PROJEKT RED.

## Run it

ES modules need a local server (opening the file directly will not work):

```bash
ruby -run -e httpd . -p 5180
```

Then open http://localhost:5180. Three.js and the fonts load from CDNs, so the first load needs a network connection.

## Pages

| Page | What it does |
|---|---|
| `index.html` | In-game footage hero loop (`assets/video/`), manifesto scrub, pinned horizontal divisions, counters over circuit traces, pinned exploding product, subsidiaries marquee, newsroom, JOIN THE FAMILY |
| `divisions.html` / `division.html?d=<id>` | Tile grid with hover previews; editorial detail page (moodboard image 8) for each of the 5 divisions |
| `products.html` / `product.html?p=<id>` | FLIP-filtered catalogue; pinned 3D viewer (drag or arrow keys to rotate, scroll to explode) with a device-overview spec panel |
| `security.html` | Dotted threat-map globe with hoverable/focusable nodes, plus the Saburo Protocol panel |
| `restricted.html?s=<module>` | Company / Investors / Careers (v1.1): an in-world “clearance pending” screen, and a theatrical loyalty assessment that sends nothing |
| `case-study.html` | Out-of-fiction notice |

## Hidden: breach mode

Use the Konami code (↑ ↑ ↓ ↓ ← → ← → B A), or click any `127.0.0.1` tag five times. Restore it by typing `shutdown`
in the terminal or pressing RESTORE.

## Where things live

| File | What it is |
|---|---|
| `css/site.css` | Tokens (palette from the PRD), shell, every component. Breach mode is the single `html.breach` class |
| `js/core.js` | Global shell: boot intro, rail, nav + clock, reticle cursor, page wipe, footer, sound, motion/halt state, breach mode, text helpers |
| `js/data.js` | All in-world copy: divisions, products, news, subsidiaries, threat-map nodes |
| `js/loops.js` | Video loops: real `<video>` or procedural shader “footage” (see below) |
| `js/loops3d.js` | Three.js loops for Banking (card over a circuit board) and Manufacturing (wireframe plant with glowing pipes) |
| `js/models.js` | Procedural product models with exploded-view rig, viewer and thumbnails |
| `js/globe.js` | Security threat map |
| `js/home.js`, `js/pages.js` | Page wiring |

## Swapping in real video

Every loop is a `.loop` element. Give it a source and it plays the file instead of the shader, with the same
visibility, two-at-a-time and Save-Data rules:

```html
<div class="loop" data-loop="security" data-src="video/security.webm, video/security.mp4" data-poster="video/security.jpg"></div>
```

For division panels, add `src` fields in `js/data.js` and pass them through in `home.js` / `pages.js`.

## Departures from the PRD

- **Stack.** The PRD calls for Next.js, R3F, GSAP and Lenis; this machine has no Node, so this is static HTML and ES modules with Three.js from a CDN. Each module maps one-to-one onto a component.
- **Assets.** Product models and division loops are generated in code. The home hero uses in-game footage (Cyberpunk 2077, via a YouTube lore video), cropped and re-encoded to `assets/video/hero-1280.mp4` and `hero-720.mp4`; the PRD originally ruled out game footage, so check CD PROJEKT RED’s fan content guidelines before publishing.
- **Scroll.** Native scrolling with sticky pinning instead of Lenis.
