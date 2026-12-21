<div align="center">

# Brumas RPG — Foundry VTT System

**Sistema não oficial para Foundry VTT do [Brumas RPG](https://brumasrpg.com.br/), o RPG narrativo D12 criado por Alex “Cardhial” Devillart.**

[![Foundry VTT](https://img.shields.io/badge/Foundry%20VTT-v13.350%20--%20v14.x-ff6400?style=for-the-badge&logo=foundryvirtualtabletop&logoColor=white)](https://foundryvtt.com/)
[![Version](https://img.shields.io/badge/Version-0.0.2-ba35f2?style=for-the-badge)](system.json)
[![License](https://img.shields.io/badge/License-CC%20BY--NC--SA%204.0-e2bd6c?style=for-the-badge)](LICENSE)
[![Languages](https://img.shields.io/badge/Idiomas-pt--BR%20%7C%20en-3b82f6?style=for-the-badge)](lang/pt-br.json)
[![Tests](https://img.shields.io/badge/Tests-126%20passing-22c55e?style=for-the-badge)](tests/)
[![Dice So Nice](https://img.shields.io/badge/Dice%20So%20Nice-Custom%203D%20d12-ffcc3a?style=for-the-badge)](docs/dice-faces.md)
[![Runtime Deps](https://img.shields.io/badge/Runtime%20Deps-Zero%20(ESM)-14121f?style=for-the-badge)](package.json)

</div>

---

## Visual Showcase

### Ficha de Personagem — "Grimório Obsidiana" (5 Abas Jogáveis)
![Ficha de Personagem — Aba Talentos](docs/screenshots/sheet-talents.png)

### Pop-up Expansível do Acervo & Painel do Mestre
| Acervo Expansível com Busca e Abas | Macro Painel do Mestre (Edição, Ativação, XP e PC) |
| :---: | :---: |
| ![Pop-up do Acervo](docs/screenshots/collection-popup.png) | ![Painel do Mestre](docs/screenshots/gm-panel.png) |

### Cartas 3D em Relevo & Moedas do Destino (Blender 5.3 Cycles)
![5 Cartas 3D em Relevo](docs/screenshots/cards-3d-showcase.png)

| Drop 3D das Moedas no Tabletop (Todos os Jogadores) | Dados Customizados d12 (Dice So Nice) |
| :---: | :---: |
| ![Moedas Caindo no Tabletop](docs/screenshots/fx-coin-drop.png) | ![Dados Customizados d12](docs/dice-preview.png) |

<div align="center">
  <img src="assets/coins/chaos-coin-preview.gif" alt="Moeda do Caos 3D" width="96" />
  <img src="assets/coins/inspiration-coin-preview.gif" alt="Moeda da Inspiração 3D" width="96" />
  <img src="assets/cards/card-3d-combat-preview.gif" alt="Carta 3D Combate" width="96" />
  <img src="assets/cards/card-3d-movement-preview.gif" alt="Carta 3D Movimento" width="96" />
  <img src="assets/cards/card-3d-survival-preview.gif" alt="Carta 3D Sobrevivência" width="96" />
  <img src="assets/cards/card-3d-social-preview.gif" alt="Carta 3D Social" width="96" />
  <img src="assets/cards/card-3d-occult-preview.gif" alt="Carta 3D Oculto" width="96" />
</div>

---

## Licensing & Credits

> “Este material utiliza as regras e o sistema Brumas RPG, criado por Alex ‘Cardhial’ Devillart. Este é um material não oficial e não licenciado comercialmente.”

- **Rules & Intellectual Property:** **Alex "Cardhial" Devillart** — Portal BrumasRPG (<https://brumasrpg.com.br/>).
- **Official Licensing (Licenciamento Aberto Controlado):** <https://brumasrpg.com.br/licenciamento> (full terms saved in [docs/licenciamento-brumas.md](docs/licenciamento-brumas.md)). Non-commercial fan-made support material is permitted with the mandatory attribution above; commercial use or monetization requires prior formal authorization.
- The official rules PDF (`brpg.pdf`, also in `docs/SISTEMA/`) is **not** redistributed for commercial purposes and is ignored by git; raw manual dumps stay out of public commits unless authorized.
- System code, styles, SVG icons, Blender 3D assets and catalog compilation: original work for this repository. `tools/pack.mjs` is a development-only wrapper around the official `@foundryvtt/foundryvtt-cli` (not required at runtime).

---

## What the system implements

- **Playable 5-Tab Character Sheet (`character`)**:
  - **Always-visible Identity Spine + HUD Cockpit:** vertical 9:16 portrait (file picker or Imgur/URL link), Vitality Condition badge, Concept/Trade, XP, **Painel GM** button, **Expandir em Pop-up** dock, COR / MD / ESP attributes, animated HUD bars for **PV (`10 + COR×3`, may go negative)**, **PB (`3 + ESP`)**, and **PC (`2`, or `3` with MD 3)**, plus Blender 3D **Destiny Coins** (Chaos / Inspiration).
  - **5 Floating-Island Tabs:** **Talentos**, **Equip. & Poderes**, **Conhec. & Peculiar.**, **Cartas** (with `+N` badge when a draw is earned) and **Diário**.
  - **Play Mode vs. Edit Mode (`system.editMode` & `system.active`):** in normal Play Mode, players cannot freely type arbitrary PV, PB, PC, XP, attributes, coins or draw cards at will — they play through the official rules while the GM manages structural edits, character activation, XP and PC via the **Painel do Mestre** macro.
  - **Expandable Pop-ups:** every section expands into a searchable `ApplicationV2` Collection Pop-up (`BrumasCollectionSheet`), and clicking any Talent or Item opens the collapsible **Ver detalhes** modal.
- **Talents as Items (`talent`) — GM-Only Creation:** all 5 Talents are embedded Items (key, level 1–5, description, icon). Only the **GM** can create, drop or manually adjust Talents; players evolve Talents by spending **XP** (`150 / 225 / 300 / 450 XP`).
- **Automated Conflict Tests & Attacks (`rollConflict`, `rollItemAttack`):**
  - Spending **1 PB** validates available PB and automatically deducts 1 PB.
  - Rolling **`1`** automatically awards **Chaos Coins** (cap 3); rolling **`12`** automatically awards **Inspiration Coins** (cap 3).
  - Scoring **3+ successes and ≥50%** automatically records a pending Extra Action Card draw and triggers the **Earned Card Pop-up** (3D flip reveal, Keep / Replace 1 of 3 / Discard — strictly enforcing the 3-card hand limit).
  - Weapons and Powers normalize catalog damage dice (`1d6 + bônus de COR`, etc.) and resolve Full, Partial, Critical and Extraordinary damage.
- **Secret Extra Action Cards & Blender 3D Stage FX:**
  - All 25 official cards (5 per Talent) with **Blender 5.3 Cycles 3D embossed animated card backs** (`assets/cards/card-3d-*-sheet.png`).
  - **Total card secrecy:** when a player earns a card, **all other players and the GM** see ONLY the **3D embossed card back rising on the tabletop** (via `system.brumas-rpg` socket — never posted to chat). On the **Cartas** tab, only the owning player sees the card face; the GM and other players see the animated 3D card back until the card is played.
- **Tabletop 3D Destiny Coin Drop (All Players):**
  - Only the **GM (Narrator)** can trigger a **Chaotic Event** (3 Chaos Coins); the **Player** triggers an **Inspiring Event** (3 Inspiration Coins).
  - Triggering either event broadcasts via socket so **every connected client** sees 3 spinning **Blender 3D Coins** drop and bounce onto the tabletop with a radial shockwave and event banner.
- **Compendium Packs (233 Items + 6 Macros):**
  - Item packs with **Corpo / Mente / Espírito** folders: `talentos` (5), `conhecimentos` (71), `vantagens` (61), `desvantagens` (57), `armas` (16), `armaduras` (9), `escudos` (3), `poderes` (6).
  - `macros` pack (`game.brumas.macros.*`): **Painel do Mestre — Gestão de Personagem** (`manageCharacter`: Edit Mode, Activate Character, +XP, +PC) + 5 world-item creation macros (`createTalent`, `createPeculiarity`, `createKnowledge`, `createEquipment`, `createPower`).
- **NPC Actor (`npc`):** Pressure/Resistance per Talent with effective values by Vitality condition, life modifier `0.5–8`, Absorption, up to 5 attacks and notes.
- **Dice So Nice (`recommends`):** custom 256×256 d12 textures (`assets/dice/`), `brumas` dark & `brumas-light` systems, and all 4 official colorsets (Talent purple, Knowledge black, Advantage green, Bonus yellow).

---

## Structure

```
system.json              Manifest (documentTypes, packs, socket: true; no template.json)
module/
  brumas.mjs             Entry point: init/ready hooks, sheets, DsN, socket FX
  config.mjs             CONFIG.BRUMAS (attributes, Talents, Skill catalog, icons, cardBacks)
  data/                  TypeDataModels: character, npc, talent, knowledge, peculiarity, equipment, power
  documents/actor.mjs    BrumasActor: GM locks, Conflict/Attack rolls, PB/Coin/Card automation, NPC attacks
  fx/tabletop-fx.mjs     Socket Tabletop FX (3D Coin Drop, 3D Embossed Card Surprise, Earned Card Pop-up)
  rolls/                 BrumasRoll (Roll subclass) and Conflict Test dialog
  rules/                 Pure rules (zero Foundry globals): pool, result, coins, cards, derived, npc, vitality, xp, items, hud, groups
  catalog/               Generators from docs/SISTEMA + shared Item builders
  macros.mjs             GM Management Panel + 5 world-item creation macros (`game.brumas.macros.*`)
  sheets/                ApplicationV2 sheets (Character, NPC, Item, Collection Pop-up, Item Detail, Portrait URL)
  dice/                  Dice So Nice integration
templates/               Handlebars templates (actor, item, dialog, chat)
styles/brumas.css        "Grimório Obsidiana" design system (WCAG AA, container queries, GPU-only motion)
assets/
  cards/                 5 official card backs + Blender 3D spritesheets, GIF previews & .blend source
  coins/                 Blender 3D coin spritesheets, GIF previews & .blend source
  dice/                  Custom d12 textures (labels, labels-light, bump, emissive)
  icons/                 Original SVG icons
lang/                    pt-br.json and en.json (466 keys, 100% parity)
packs/                   Compiled LevelDB compendiums + packs/_source/ JSON sources
docs/                    rules-digest, licensing, dice docs, screenshots/
tools/                   build-catalog.mjs, pack.mjs, validate.mjs, blender-destiny-coins.py, blender-extra-cards.py
tests/                   node --test suites (126 tests)
```

---

## Installing for testing

Foundry requires the folder name to equal the system id (`brumas-rpg`).

1. Copy or link this repository to `<User Data>/Data/systems/brumas-rpg`:

   ```powershell
   New-Item -ItemType Junction -Path "<User Data>\Data\systems\brumas-rpg" -Target "D:\path\to\brumas-rpg-fvtt-test"
   ```

2. Restart Foundry, create/launch a **Brumas RPG** world, and drag items or macros from the **Compendium Packs** sidebar.

## Development checks

No runtime dependencies. Node 22+ is enough (`@foundryvtt/foundryvtt-cli` is dev-only for pack compilation).

```sh
npm test                     # node tools/validate.mjs && node --test tests/*.test.mjs
npm run validate             # static checks only
npm run catalog              # regenerate module/catalog + packs/_source from docs/SISTEMA
npm run packs:compile        # compile packs/_source/<pack> into packs/<pack> (LevelDB)
npm run packs:verify         # verify LevelDB packs match JSON sources
```
