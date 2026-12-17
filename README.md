# FPV Navy

Original first-person naval warfare browser game. Commission a captain in the cabin logbook, then fight from the bridge: sail, look, and fire a deck gun against enemy squadrons.

## Quick start

```bash
npm install
npm run dev
npm run build
npm run preview
```

Open in a desktop browser. Flow: character creator, then either solo battle (click for pointer lock) or a multiplayer room, win or lose, restart.

## Multiplayer

Signal the fleet from the logbook. Create a room or join with a short code. Channels are named `fpv-navy:<room>` and use Supabase Realtime Presence (who is aboard) and Broadcast (ships, shots, scores). No database tables are written. Solo play does not open a channel.

Share the room code or the page link (`?room=CODE`). The earliest captain is admiral: everyone marks ready, then the admiral weighs anchor. First to 3 sinkings wins. Hostile sails are marked separately from human captains.

After `npm run build`, `node scripts/multiplayer-smoke.mjs` joins two browsers to one room and checks presence, movement, and gunfire. It needs network access to the Supabase project.

GitHub Pages is not enabled here. The Vite build uses `base: './'` so `dist/` can be published later as a static site.

## Controls

| Input | Action |
|--------|--------|
| W / S | Throttle |
| A / D | Rudder |
| Mouse | Look (pointer lock, RedHot-style sensitivity) |
| LMB or Space | Fire deck gun |
| Esc | Release pointer lock |

## Art and type

- **Look:** Hand-painted 2D / illustrated bridge view. Flat fills from a five-color sea-and-steel palette, paper texture, wobbly ink, painted ships and deck props.
- **Palette:** [`docs/PALETTE.md`](docs/PALETTE.md) (`ink`, `steel`, `sea`, `paper`, `rust`).
- **Font:** [Cinzel](https://fonts.google.com/specimen/Cinzel) (SIL OFL), bundled in `public/fonts/` with `Cinzel-OFL.txt`.

Character parts are procedural canvas strokes. No stock assets.

## Feel

WebAudio gun, splash, hit, and wave ambience. Recoil, muzzle flash, screen shake, smoke and splash particles.

## Screenshots

See [`docs/screenshots/`](docs/screenshots/). Regenerate with `npm run screenshots`.