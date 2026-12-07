# Myelon Systems website

The one-page company site for Myelon Systems. It is plain HTML, CSS and JavaScript modules, with no build step and no dependencies.

## Run it locally

The browser only loads JavaScript modules over HTTP, so opening `index.html` directly from disk won't work. Serve the folder instead:

```sh
python -m http.server 8080
# or: npx serve .
```

Then open http://localhost:8080.

## Project layout

```
index.html              The page
404.html                "Page not found", served by GitHub Pages for any missing address
css/styles.css          All styles (tokens at the top, then sections, then breakpoints)
js/
  main.js               Entry point: starts the hero and the tiles
  hero/
    hero.js             The WebGL glass form: canvas, animation loop, hover/click
    shader.js           Vertex and fragment shaders (GLSL in template strings)
    camera.js           Camera values and 3D maths, shared by shader.js and hero.js
    shapes.js           The hero's states and their accessible descriptions
    webgl.js            Small helpers to compile a program and draw a full-screen triangle
  tiles/
    tiles.js            The three "what we build" tiles: sizing, animation, hover
    models.js           Voxel models (brain, robot arm, sim) and their colours
    voxels.js           Isometric voxel renderer for a 2D canvas
assets/
  logo.svg              Header logo (cropped to the artwork)
  favicon.svg           Browser tab icon; turns white when the browser is in dark mode
  apple-touch-icon.png  180×180 home-screen icon
  form.jpg              Still image of the form, shown when WebGL or JavaScript is unavailable
  og.png                1200×630 link-preview image (X, LinkedIn, Slack)
brand/                  Brand kit for use elsewhere; not used by the site
  logo.svg              Full logo for light backgrounds
  logo-white.svg        Full logo for dark backgrounds
  mark.svg              The M on its own, black
  mark-white.svg        The M on its own, white
  avatar.png            800×800 profile picture (X, LinkedIn, GitHub)
  x-header.png          1500×500
  linkedin-cover.png    2256×382 (2× LinkedIn's 1128×191)
ref/                    Original logo files and brand sheet from the designer
```

## Brand

- Colours, from the brand sheet in `ref/`: Ink `#000000`, Signal `#FB6107`, Data `#0197F6`, Highlight `#FFD300`, Accent `#A67DB8`, Paper `#FFFFFF`. The site uses Ink and Paper, plus Signal for the keyboard focus outline (`--signal` in `css/styles.css`).
- The logo's lettering is Space Grotesk (SIL Open Font License). In every SVG outside `ref/`, the letters are converted to shapes, so the logo looks the same on machines without the font. The files in `ref/` use live text and only display correctly where Space Grotesk is installed.

## How the hero works

- `shader.js` ray-marches a signed distance field. Four shapes (`blob`, `spike`, `wave`, `net`) are blended by the `uW` weights, so changing state is a smooth morph rather than a cut.
- `hero.js` eases those weights toward the target state each frame. It also turns the view slowly, leans it toward the mouse, and adds ripples (`uP`) on click and now and then while resting.
- Hover and click detection casts a ray using the same camera as the shader (`camera.js`), so it always matches what is drawn.
- `?shape=spike`, `?shape=wave` or `?shape=net` opens the page already in that state.

Common tweaks:

| Change | Where |
| --- | --- |
| Size of the form | `CAMERA.focal` in `js/hero/camera.js` (higher = bigger) |
| Spin speed and resting angle | `SPIN_SPEED`, `YAW`, `PITCH` in `js/hero/hero.js` |
| Delay before it settles back | `RELEASE_DELAY` in `js/hero/hero.js` |
| Shape of a state | the matching function (`spike`, `wave`, `net`) in `js/hero/shader.js` |
| Which state each tile triggers | `HERO_STATE` in `js/tiles/tiles.js` |

## Accessibility and fallbacks

- **Reduced motion:** with `prefers-reduced-motion`, the hero draws a single still frame and the tiles don't animate.
- **No WebGL, no JavaScript, or a very old browser:** `<html>` lacks the `js` class or gets `no-webgl`, and CSS shows `assets/form.jpg` in the hero's place.
- **Saving power:** the hero pauses when it is off screen or the tab is hidden, and lowers its render resolution if frames are slow.

## Before going live

These are still placeholders in `index.html`:

- [ ] Contact email: `hello@myelon.example`, in two places
- [ ] X link: currently `https://x.com/`
- [ ] LinkedIn link: currently `https://www.linkedin.com/`
- [ ] `<base href="/">` in `404.html`: keep `/` for a custom domain or myelon-systems.github.io; use `/repo-name/` for a project site
- [ ] Domain in the link-preview tags (`og:url`, `og:image`, `twitter:image`): currently `https://myelon.example`

The GitHub link already points to https://github.com/Myelon-Systems.

## Deploying

Upload `index.html`, `404.html`, `css/`, `js/` and `assets/` to any static host, such as GitHub Pages, Netlify, Cloudflare Pages or Vercel. `brand/`, `ref/` and this README don't need to be published.
