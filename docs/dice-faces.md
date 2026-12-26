# Dice faces (Dice So Nice) - Brumas RPG

Status: **implemented and verified live in Foundry VTT 14.367** (Dice So Nice active: custom d12 faces and the four official colorsets rendered on rolls).
Sources: [Dados Customizados.md](./Dados%20Customizados.md) (official symbols and color-to-source GIFs), `tools/dice/sources/*.png`, and the four palette JPEGs at the repo root.

## Face mapping (d12, labels follow value order)

| Value | Key | Meaning | Symbol |
|---|---|---|---|
| 1 | `critical-failure` | 1 failure + Chaos Coin | skull (official) |
| 2-7 | `failure` | 1 failure | blank / transparent (no symbol) |
| 8-11 | `success` | 1 success | serif `1` (official) |
| 12 | `extraordinary` | 1 success + Inspiration Coin | lightning bolt (official, glows) |

## Official Colorsets

| Source | Colorset ID | DsN System | Background | Edge | Outline | Foreground |
|---|---|---|---|---|---|---|
| Talentos (`talent`) | `brumas-talent` | `brumas` (dark ink) | `#BA35F2` | `#7B17A6` | `#0D0D0D` | `#0D0D0D` |
| Conhecimentos (`knowledge`) | `brumas-knowledge` | `brumas-light` (light ink) | `#3B3B3B` | `#0B0B0B` | `#0B0B0B` | `#F2F2F2` |
| Vantagens (`advantage`) | `brumas-advantage` | `brumas` (dark ink) | `#79F281` | `#0C590A` | `#044002` | `#0D0D0D` |
| Bônus (`bonus`) | `brumas-bonus` | `brumas` (dark ink) | `#FFCC3A` | `#BF7E06` | `#714E01` | `#0D0D0D` |

## Files (all 256x256 PNG)

- `assets/dice/labels/<key>.png` - RGBA dark ink (`#0B0B0B`) for purple, green, yellow dice
- `assets/dice/labels-light/<key>.png` - RGBA light ink (`#F2F2F2`) for black die
- `assets/dice/bump/<key>.png` - height map
- `assets/dice/emissive/<key>.png` - glow map (black except `extraordinary`)
- `docs/dice-preview.png` - preview sheet (not a DsN 3D render)
- Regenerate: `python tools/dice/make_faces.py` (needs Pillow)

## Integration

1. `system.json`: `relationships.recommends` lists `dice-so-nice` (cosmetic, optional).
2. `module/dice/dice-so-nice.mjs`: registers `brumas` + `brumas-light` systems, d12 presets and the 4 colorsets on `diceSoNiceReady`, and exposes `applyDiceAppearance(terms)`.
3. `module/brumas.mjs`: wires `Hooks.once("diceSoNiceReady", ...)`.
4. `module/rolls/brumas-roll.mjs`: `BrumasRoll.fromPool` decorates roll terms with `term.options.appearance` by source (`talent`, `knowledge`, `advantage`, `bonus`); `narrator` and non-custom rolls keep default dice.
5. `lang/pt-br.json` & `lang/en.json`: `BRUMAS.DiceSoNice.*` keys.

## Pending runtime QA

- Verify in live Foundry VTT (13.350 / 14.x) with Dice So Nice active that label index order matches face values 1..12, that `knowledge` renders white symbols on the black die, and that rolling without Dice So Nice installed produces zero errors.
