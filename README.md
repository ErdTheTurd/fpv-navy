# FPV Navy

Original first-person naval warfare browser game. Commission a hand-illustrated captain, then fight from the bridge: sail, look, and fire a deck gun against enemy squadrons in short waves.

## Quick start

```bash
npm install
npm run dev      # development server
npm run build    # static output in dist/
npm run preview  # serve dist/ locally
```

Open the dev or preview URL in a **desktop browser**. Flow: character creator → battle (click to pointer-lock) → win/lose → restart.

### GitHub Pages (later)

The project uses Vite with `base: './'` so `dist/` can be deployed as a static site (e.g. GitHub Pages `gh-pages` branch or Actions artifact). **Pages is not enabled in this repo by default.**

## Controls

| Input | Action |
|--------|--------|
| **W / S** | Ahead / astern throttle |
| **A / D** | Port / starboard rudder |
| **Mouse** | Look around (pointer lock) |
| **LMB** or **Space** | Fire deck gun |
| **Esc** | Release pointer lock |
| Sensitivity slider | Adjust look speed (top-right in battle) |

On-screen hints appear during battle.

## Art & typography

- **Look:** Hand-painted 2D sensibility — layered canvas portraits, limited palette, painterly post-process on the 3D seascape (quantized colors, grain, edge wash).
- **Palette:** Documented in [`docs/PALETTE.md`](docs/PALETTE.md) (`ink`, `deep-sea`, `sea-mist`, `foam`, `sky-dawn`, etc.).
- **Fonts:** [Cinzel](https://fonts.google.com/specimen/Cinzel) (display titles) and [EB Garamond](https://fonts.google.com/specimen/EB+Garamond) (body/UI) — bundled under `public/fonts/` with `Cinzel-OFL.txt` and `OFL.txt`.

Character parts (face, hair, uniform, insignia) are **procedural vector strokes** with deliberate wobble and paper texture — not stock assets or AI imagery.

## Tech

- TypeScript + Vite (static bundle)
- Three.js for ocean, ships, first-person bridge; custom GLSL painterly pass
- Canvas 2D character illustrator

## Screenshots

See [`docs/screenshots/`](docs/screenshots/).

## License

Game code: project default. Font: OFL — see `public/fonts/OFL.txt`.