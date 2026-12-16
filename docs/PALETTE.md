# FPV Navy — Color Palette

Deliberate limited palette for hand-painted naval atmosphere. All UI and procedural art pull from these tokens.

| Token | Hex | Use |
|-------|-----|-----|
| `ink` | `#1a2332` | Outlines, deep shadows, HUD text |
| `deep-sea` | `#1e4d6b` | Horizon water, uniform shadows |
| `sea-mist` | `#4a7c9b` | Mid-water, secondary UI |
| `foam` | `#c8dde8` | Wave highlights, light UI |
| `sky-dawn` | `#e8c9a0` | Sky gradient low |
| `sky-haze` | `#9cb8c9` | Sky gradient high |
| `brass` | `#b8860b` | Insignia, shell casings, accents |
| `rope` | `#8b6914` | Deck wood, hair browns |
| `canvas` | `#e8dcc8` | Paper UI background, skin base |
| `uniform-blue` | `#2c4a6e` | Player default coat (customizable hue) |
| `blood-rust` | `#8b3a3a` | Damage flashes, enemy markers |
| `smoke` | `#5a5a5a` | Gun smoke, disabled UI |

Character skin tones are derived by shifting `canvas` saturation/lightness within fixed bounds so all tones stay in-family.