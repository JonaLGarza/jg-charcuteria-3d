# JG Charcutería 3D

The site of a charcuterie shop, built around a 3D board. Scroll and the food falls into place, start from a ready-made idea or build your own, and order it on WhatsApp.

Built with React 19, TypeScript, Three.js and React Three Fiber. In Spanish and English (`?lang=en`).

![The opening screen: ingredients floating above a walnut board](public/og.jpg)

## What to look at

- **Everything is modelled in code.** The 14 ingredients, the board and all textures come from geometry functions and canvas painting ([`src/scene/food.ts`](src/scene/food.ts), [`src/scene/textures.ts`](src/scene/textures.ts)). No downloaded models, no image files, no HDR.
- **Ingredients find their own place.** [`layoutBoard`](src/lib/layout.ts) treats each one as a circle that repels its neighbours and stays on the board. It is deterministic, and the tests check **every possible combination** on all three board sizes.
- **You can touch the food.** Drag a piece and the others make room while it is still in the air; tap it to name it, move it or remove it. Dragging the board turns it, and on phones swiping over the food still scrolls the page ([`src/components/Turntable.tsx`](src/components/Turntable.tsx)).
- **It ends somewhere.** Order the board on WhatsApp with everything written out, save a photo rendered at full size, or share a link that restores every piece in its place.
- **The board has weight.** Each piece tilts and dips it as it lands, depending on where it falls and how fast. The camera leans a little towards the pointer until you start building.
- **It answers what customers ask.** Ideas swap the food in one click, the builder names common allergens as you choose, and the page explains price, sizes and how ordering works.
- **Scroll drives the scene, springs finish it.** Scroll sets where each piece should be; a damped spring with a bounce takes it there ([`src/scene/Board.tsx`](src/scene/Board.tsx)). Scrolling back up plays it in reverse.
- **It only draws when something moves.** The canvas renders on demand and stops once the board is at rest.
- **The 3D waits for you.** The opening screen is a picture of the scene's exact first frame; Three.js loads on the first move, touch or scroll and takes over in place. Lighthouse scores 100 in every category, on mobile and desktop. After changing the models or the opening shot, regenerate the picture with [`scripts/poster.mjs`](scripts/poster.mjs).
- **Modern CSS for the rest.** Registered colour properties for the section changes, scroll-driven animations for the text, `linear()` spring easing for the buttons, and a view transition for the language switch.

## Accessibility and resilience

- The builder uses native radio buttons and checkboxes; changes are announced, and focusing an ingredient lifts it in 3D.
- With reduced motion, the board is shown already assembled and nothing floats or bounces.
- Without WebGL, or if the 3D code fails to load, the builder still works.
- axe checks run on every section in CI.

## Size (gzip)

| Part | Size |
| --- | --- |
| Page (React, UI, text) | 81 KB |
| 3D scene, loaded on the first interaction | 255 KB |
| CSS | 8 KB |
| Opening picture | 64 KB |

## Run it

```bash
yarn install
yarn dev
```

| Command | What it does |
| --- | --- |
| `yarn test` | Layout, share-link, order and idea tests |
| `yarn build && yarn test:e2e` | Playwright tests on desktop and mobile |
| `yarn lint` | ESLint |

If Playwright has no browser of its own, set `CHROMIUM_PATH`.

## Deployment

CI deploys `main` to GitHub Pages once the repository is public and Pages is set to **GitHub Actions** in the repository settings.
