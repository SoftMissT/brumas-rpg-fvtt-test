---
title: "OMNI-SYSTEM V2.6.2 - Macros Brumas RPG - 7 Ícones V01"
template: "OMNI-SYSTEM"
version: "2.6.2"
engine: "ChatGPT Imagens 2.6"
mode: "coleção"
ratio: "1:1"
created: "2027-01-02"
status: "Vigente - compilação textual G5 PASS; validação visual pendente"
tags:
  - artemis
  - omni-system
  - brumas-rpg
  - gpt-image-2-6
---

# OMNI-SYSTEM V2.6.2 · Macros Brumas RPG · 7 Ícones (V01)

> **Origem:** substitui os 7 ícones SVG atuais em `packs/_source/macros/*.json` (`knowledge.svg`, `equipment.svg`, `peculiarity.svg`, `power.svg`, `talent-combat.svg`, `talent-occult.svg`, `tool.svg`) seguindo integralmente a matriz **OMNI-SYSTEM V2.6.2** para **ChatGPT Imagens 2.6**.

## Resumo de Ideia e Direção (7 Ícones)

| # | Macro | SVG atual | Modo OMNI | Ideia visual e motivo central | Cores de acento |
|---|---|---|---|---|---|
| 1 | **Criar Conhecimento** | `knowledge.svg` | `ITEM` | Tomo aberto encadernado em couro escuro com marcador de latão e runas abstratas (sem palavras legíveis) | `#E2BD6C`, `#3B3B3B` |
| 2 | **Criar Item (Equipamento)** | `equipment.svg` | `EQUIPMENT` | Espada longa de aço prateado cruzada atrás de um escudo de madeira com aro de latão | `#CBD5E1`, `#E2BD6C` |
| 3 | **Criar Peculiaridade** | `peculiarity.svg` | `ITEM` | Máscara teatral dupla: metade esquerda ouro polido, metade direita obsidiana fosca rachada | `#E2BD6C`, `#1E1B2E` |
| 4 | **Criar Poder** | `power.svg` | `SKILL` | Orbe arcano flutuante com anéis de energia violeta e dourada | `#BA35F2`, `#E2BD6C` |
| 5 | **Criar Talento** | `talent-combat.svg` | `HUD` | Lança e adaga cruzadas diante de uma coroa de louros dourada | `#BA35F2`, `#E2BD6C` |
| 6 | **Painel do Mestre - Gestão de Personagem** | `talent-occult.svg` | `HUD` | Coroa dourada de narrador suspensa sobre um dado d12 facetado | `#E2BD6C`, `#7C3AED` |
| 7 | **Relatório de Bugs (Exportar para Jornal)** | `tool.svg` | `ITEM` | Escaravelho mecânico de latão ao lado de um pergaminho selado com cera | `#E2BD6C`, `#94A3B8` |

## Referências Verificadas (G1/G2)

| ID | Obra / Fonte | Status e data | Detalhe observado vs inferência | Função | Aplicação |
|---|---|---|---|---|---|
| `OMNI-ICONS` | `OMNI-SYSTEM V2.6.2 - Biblioteca Universal de Ícones.md` | lida integralmente (2027-01-02) | Matriz de 11 seções, moldura hexagonal point-up dourada 88%, borda 3%, interior escuro, leitura 64/32 px | Moldura, escala e estilo base | `MATERIAL`, `STYLES`, `FRAME LAYOUT`, `RENDER QUALITY` |
| `MACROS-PACK` | `packs/_source/macros/*.json` (`brumas-rpg`) | lido no repositório (2027-01-02) | 7 macros com `img` apontando para `assets/icons/*.svg` | Inventário exato dos alvos | `FORM`, `DETAILS` |
| `GPT-26` | OpenAI GPT Image 2.6 guide (citado em `OMNI-SYSTEM V2.6.2`) | documental no template (2026-12-27) | Linguagem natural sem flags/pesos/CFG; proporção `1:1` na interface | Motor alvo | Bloco de prompt e parâmetros |

---

## 1. Criar Conhecimento (`icon_macro_knowledge.webp`)

```text
FORM
Create one complete miniature inventory illustration of an open leather-bound arcane tome with a slender brass bookmark ribbon, framed inside one centered hexagonal game UI icon.
Treat the open tome and its brass bookmark as a single readable focal group.

MATERIAL
One regular six-sided golden frame with a narrow illustrated bevel, crisp continuous edges and restrained inner glow. Use the same frame geometry and gold finish across the collection.
Draw the tome with matte dark-charcoal leather covers, warm ivory parchment pages, clean inked page edges and brushed brass hardware; separate solid surfaces from any specified energy.

LIGHTING
Use localized illustrated rim light, controlled gradients and clean dark-to-light separation. Apply a restrained warm golden-amber glow along the abstract geometric glyphs above the open pages. The gold frame stays visually subordinate.

STYLES
Strictly 2D hand-illustrated Korean system-fantasy manhwa game UI. Solo Leveling (DUBU / REDICE): recognizable silhouettes and graphic shadow masses. Solo Leveling: ARISE: compact inventory composition, not its interface design or 3D finish. Pick Me Up: isolated magical reward motifs against dark fields. Use crisp contours, deliberate painted color planes and selective highlights; no photorealism or 3D rendering.

CAMERA
Straight-on orthographic presentation of the frame, with a slight three-quarter tilt on the open tome so both page spreads and spine read clearly.

FRAME LAYOUT
Square 1:1 canvas. Center the complete hexagonal frame; point-up orientation, matching margins on opposite sides, outer extent approximately 88% of the canvas on its longest axis. Use a consistent thin border, approximately 3% of the canvas width. Fit the open tome within approximately 75% of the usable inner hexagon on its longest axis; preserve a visible dark separation from the frame. Do not crop the frame or book corners.

RENDER QUALITY
Crisp illustrated edges, deliberate local-color shapes, selective detail and clean tonal separation. Prioritize recognition after downscaling to 64 px and 32 px; fine ornament must remain subordinate. No photorealistic surface noise or 3D-rendered finish.

ENVIRONMENT
Dark atmospheric inset within the hexagon, with subdued dark exterior corners outside the gold frame. Keep the inset quieter than the symbol; no loose particles. No scenery, horizon or ground.

COLOR
Subject accents: warm antique gold (#E2BD6C), ivory parchment and deep charcoal (#3B3B3B). Preserve the golden frame and dark inset. Distinguish the tome from the frame by dark leather contrast along its outer edges. Use controlled saturation and colored shadow masses.

DETAILS
Secondary details: abstract non-readable geometric rune strokes hovering lightly over the pages.
Interface role: Foundry VTT macro icon for creating Knowledge items.
Translate functional descriptors into the visual motif, not text labels. Keep small details away from critical silhouette edges.

CONSTRAINTS
Preserve the specified open tome, brass bookmark and palette; one framed asset only. No extra objects, duplicate frame, readable words, unintended text, brand logo, watermark or decorative lettering. Do not let glow obscure the silhouette.
```

---

## 2. Criar Item / Equipamento (`icon_macro_equipment.webp`)

```text
FORM
Create one complete miniature inventory illustration of a silver-steel longsword resting diagonally behind a round wooden shield with a riveted brass rim, framed inside one centered hexagonal game UI icon.
Treat the sword and shield as a single readable focal group, isolated without a wielder.

MATERIAL
One regular six-sided golden frame with a narrow illustrated bevel, crisp continuous edges and restrained inner glow. Use the same frame geometry and gold finish across the collection.
Draw the longsword with brushed silver steel blade and dark leather grip, and the shield with dark weathered wood planks, central steel boss and riveted brass rim.

LIGHTING
Use localized illustrated rim light, controlled gradients and clean dark-to-light separation. Keep all metal highlights crisp and painted along the blade bevel and shield rim; no emissive magic glow. The gold frame stays visually subordinate.

STYLES
Strictly 2D hand-illustrated Korean system-fantasy manhwa game UI. Solo Leveling (DUBU / REDICE): recognizable silhouettes and graphic shadow masses. Solo Leveling: ARISE: compact inventory composition, not its interface design or 3D finish. I’m the Max-Level Newbie: clearly shaped fantasy weapon and shield design without unnecessary filigree. Use crisp contours, deliberate painted color planes and selective highlights; no photorealism or 3D rendering.

CAMERA
Straight-on orthographic presentation of the frame, showing the shield face-on and the sword angled cleanly behind it for maximum silhouette clarity.

FRAME LAYOUT
Square 1:1 canvas. Center the complete hexagonal frame; point-up orientation, matching margins on opposite sides, outer extent approximately 88% of the canvas on its longest axis. Use a consistent thin border, approximately 3% of the canvas width. Fit the sword-and-shield group within approximately 78% of the usable inner hexagon on its longest axis; preserve a visible dark interval from the frame. Do not crop the pommel, blade tip or shield rim.

RENDER QUALITY
Crisp illustrated edges, deliberate local-color shapes, selective detail and clean tonal separation. Prioritize recognition after downscaling to 64 px and 32 px; fine rivets must remain subordinate. No photorealistic surface noise or 3D-rendered finish.

ENVIRONMENT
Dark atmospheric inset within the hexagon, with subdued dark exterior corners outside the gold frame. Keep the inset quieter than the equipment; no particles. No scenery, horizon or ground.

COLOR
Subject accents: cool silver-steel (#CBD5E1), warm wood brown and antique brass (#E2BD6C). Preserve the golden frame and dark inset. Distinguish the brass shield rim from the frame by a dark gap. Use controlled saturation and colored shadow masses.

DETAILS
Secondary details: clean blade fuller and riveted rim segments.
Interface role: Foundry VTT macro icon for creating Equipment items.
Translate functional descriptors into the visual motif, not text labels. Keep small details away from critical silhouette edges.

CONSTRAINTS
Preserve the specified sword and shield pair and palette; one framed asset only, without any character or hands. No extra objects, duplicate frame, unintended text, brand logo, watermark or decorative lettering.
```

---

## 3. Criar Peculiaridade (`icon_macro_peculiarity.webp`)

```text
FORM
Create one complete miniature inventory illustration of a twin-halved theatrical mask divided cleanly down the vertical centerline: the left half smooth polished gold and the right half matte dark obsidian with a sharp illustrated crack, framed inside one centered hexagonal game UI icon.
Treat the dual mask as a single readable focal group.

MATERIAL
One regular six-sided golden frame with a narrow illustrated bevel, crisp continuous edges and restrained inner glow. Use the same frame geometry and gold finish across the collection.
Separate the polished golden mask half from the matte chipped obsidian half using distinct painted specular and shadow planes.

LIGHTING
Use localized illustrated rim light, controlled gradients and clean dark-to-light separation. Catch a sharp highlight on the golden cheek and a cool slate rim edge along the dark obsidian cheek; no energy glow. The gold frame stays visually subordinate.

STYLES
Strictly 2D hand-illustrated Korean system-fantasy manhwa game UI. Solo Leveling (DUBU / REDICE): recognizable silhouettes and graphic shadow masses. Solo Leveling: ARISE: compact inventory composition, not its interface design or 3D finish. Use crisp contours, deliberate painted color planes and selective highlights; no photorealism or 3D rendering.

CAMERA
Straight-on orthographic presentation of the frame and mask, preserving clean left-right contrast across the mask's centerline.

FRAME LAYOUT
Square 1:1 canvas. Center the complete hexagonal frame; point-up orientation, matching margins on opposite sides, outer extent approximately 88% of the canvas on its longest axis. Use a consistent thin border, approximately 3% of the canvas width. Fit the mask within approximately 75% of the usable inner hexagon on its longest axis; preserve a visible separation from the frame. Do not crop the mask contours.

RENDER QUALITY
Crisp illustrated edges, deliberate local-color shapes, selective detail and clean tonal separation. Prioritize recognition after downscaling to 64 px and 32 px. No photorealistic surface noise or 3D-rendered finish.

ENVIRONMENT
Dark atmospheric inset within the hexagon, with subdued dark exterior corners outside the gold frame. Keep the inset quieter than the mask; no particles. No scenery, horizon or ground.

COLOR
Subject accents: antique gold (#E2BD6C) on the left half and deep obsidian-violet (#1E1B2E) with cool slate shadow on the right half. Preserve the golden frame and dark inset. Distinguish the golden mask half from the frame by a wide dark border gap.

DETAILS
Secondary details: asymmetric dual-half contrast representing advantage and disadvantage traits.
Interface role: Foundry VTT macro icon for creating Peculiarity items.
Translate functional descriptors into the visual motif, not text labels.

CONSTRAINTS
Preserve the specified dual-half mask and palette; one framed asset only. No extra objects, duplicate frame, unintended text, brand logo, watermark or decorative lettering.
```

---

## 4. Criar Poder (`icon_macro_power.webp`)

```text
FORM
Create one centered game UI icon: arcane power skill symbol.
Main symbol: luminous mystic violet orb encircled by two interlocking golden-violet energy arcs.
Treat the orb and its encircling energy arcs as a single readable focal group.

MATERIAL
One regular six-sided golden frame with a narrow illustrated bevel, crisp continuous edges and restrained inner glow. Use the same frame geometry and gold finish across the collection.
Draw the subject with clean graphic energy planes and crisp illustrated arcs.

LIGHTING
Use localized illustrated rim light, controlled gradients and clean dark-to-light separation. Keep the inner core brightest in luminous violet-white, tapering cleanly along the outer energy arcs. The gold frame stays visually subordinate.

STYLES
Strictly 2D hand-illustrated Korean system-fantasy manhwa game UI. Solo Leveling (DUBU / REDICE): recognizable silhouettes and graphic shadow masses. Solo Leveling: ARISE: compact placement with clear padding inside the hexagon. Pick Me Up: isolated magical motif against a quiet dark field. Kimetsu no Yaiba (ufotable): crisp hand-drawn energy shapes confined to the specified arcs. No photorealism or 3D rendering.

CAMERA
Straight-on orthographic presentation of the frame, with dynamic diagonal tilt on the interlocking energy arcs.

FRAME LAYOUT
Square 1:1 canvas. Center the complete hexagonal frame; point-up orientation, matching margins on opposite sides, outer extent approximately 88% of the canvas on its longest axis. Use a consistent thin border, approximately 3% of the canvas width. Fit the orb and energy arcs within approximately 60% of the usable inner hexagon on its longest axis; preserve a continuous dark interval between the arcs and the inner gold edge.

RENDER QUALITY
Crisp illustrated edges, deliberate local-color shapes, selective detail and clean tonal separation. Prioritize recognition after downscaling to 64 px and 32 px. No photorealistic surface noise or 3D-rendered finish.

ENVIRONMENT
Dark atmospheric inset within the hexagon, with subdued dark exterior corners outside the gold frame. Keep the inset quieter than the orb; omit loose particles. No scenery, horizon or ground.

COLOR
Subject accents: mystic violet (#BA35F2) and warm gold (#E2BD6C) highlights. Preserve the golden frame and dark inset. Use controlled saturation and colored shadow masses.

DETAILS
Secondary details: tapered crescent energy trails around the central orb.
Interface role: Foundry VTT macro icon for creating Power items.
Translate functional descriptors into the visual motif, not text labels. Keep small details away from critical silhouette edges.

CONSTRAINTS
Preserve the specified orb, interlocking arcs and palette; one framed asset only. No unrelated character or hands, no extra objects, duplicate frame, unintended text, brand logo, watermark or decorative lettering. Do not let glow obscure the silhouette.
```

---

## 5. Criar Talento (`icon_macro_talent.webp`)

```text
FORM
Create one centered game UI icon: combat and talent emblem.
Main symbol: crossed steel spearhead and dagger centered over a stylized golden laurel wreath.
Treat the crossed weapons and laurel wreath as a single readable focal group.

MATERIAL
One regular six-sided golden frame with a narrow illustrated bevel, crisp continuous edges and restrained inner glow. Use the same frame geometry and gold finish across the collection.
Draw the weapons with cool brushed steel blades and dark hilts, and the laurel wreath in warm muted gold with clean inked leaf planes.

LIGHTING
Use localized illustrated rim light, controlled gradients and clean dark-to-light separation. Place crisp highlights along the steel edges and upper laurel leaves; no emissive magic glow. The gold frame stays visually subordinate.

STYLES
Strictly 2D hand-illustrated Korean system-fantasy manhwa game UI. Solo Leveling (DUBU / REDICE): recognizable silhouettes and graphic shadow masses. Solo Leveling: ARISE: compact placement with clear padding inside the hexagon. I’m the Max-Level Newbie: crisp fantasy weapon silhouettes. No photorealism or 3D rendering.

CAMERA
Straight-on orthographic presentation of the frame and emblem.

FRAME LAYOUT
Square 1:1 canvas. Center the complete hexagonal frame; point-up orientation, matching margins on opposite sides, outer extent approximately 88% of the canvas on its longest axis. Use a consistent thin border, approximately 3% of the canvas width. Fit the crossed spear, dagger and laurel wreath within approximately 60% of the usable inner hexagon on its longest axis; preserve a visible dark interval from the frame.

RENDER QUALITY
Crisp illustrated edges, deliberate local-color shapes, selective detail and clean tonal separation. Prioritize recognition after downscaling to 64 px and 32 px; keep laurel leaves bold and readable. No photorealistic surface noise or 3D-rendered finish.

ENVIRONMENT
Dark atmospheric inset within the hexagon, with subdued dark exterior corners outside the gold frame. Keep the inset quieter than the emblem; no particles. No scenery, horizon or ground.

COLOR
Subject accents: cool steel grey (#CBD5E1), muted antique gold (#E2BD6C) and subtle deep violet (#BA35F2) cloth wrap on the grips. Preserve the golden frame and dark inset.

DETAILS
Secondary details: clean symmetrical laurel leaves framing the crossed weapon hilts.
Interface role: Foundry VTT macro icon for creating Talent items.
Translate functional descriptors into the visual motif, not text labels.

CONSTRAINTS
Preserve the specified crossed spear, dagger, laurel wreath and palette; one framed asset only. No extra objects, duplicate frame, unintended text, brand logo, watermark or decorative lettering.
```

---

## 6. Painel do Mestre — Gestão de Personagem (`icon_macro_gm_panel.webp`)

```text
FORM
Create one centered game UI icon: Game Master management emblem.
Main symbol: an ornate golden crown resting directly above a faceted twelve-sided die (d12).
Treat the crown and the blank faceted d12 beneath it as a single readable focal group.

MATERIAL
One regular six-sided golden frame with a narrow illustrated bevel, crisp continuous edges and restrained inner glow. Use the same frame geometry and gold finish across the collection.
Draw the crown in brushed antique gold and the d12 in dark obsidian-slate with crisp painted facet edges.

LIGHTING
Use localized illustrated rim light, controlled gradients and clean dark-to-light separation. Apply a subtle violet-gold rim highlight along the d12 facet ridges and crown peaks. The gold frame stays visually subordinate.

STYLES
Strictly 2D hand-illustrated Korean system-fantasy manhwa game UI. Solo Leveling (DUBU / REDICE): recognizable silhouettes and graphic shadow masses. Solo Leveling: ARISE: compact placement with clear padding inside the hexagon. Pick Me Up: isolated focal emblem against a quiet dark field. No photorealism or 3D rendering.

CAMERA
Straight-on orthographic presentation of the frame; the crown centered horizontally above the three-quarter angled d12.

FRAME LAYOUT
Square 1:1 canvas. Center the complete hexagonal frame; point-up orientation, matching margins on opposite sides, outer extent approximately 88% of the canvas on its longest axis. Use a consistent thin border, approximately 3% of the canvas width. Fit the crown and d12 group within approximately 60% of the usable inner hexagon on its longest axis; preserve a visible dark interval from the frame.

RENDER QUALITY
Crisp illustrated edges, deliberate local-color shapes, selective detail and clean tonal separation. Prioritize recognition after downscaling to 64 px and 32 px. No photorealistic surface noise or 3D-rendered finish.

ENVIRONMENT
Dark atmospheric inset within the hexagon, with subdued dark exterior corners outside the gold frame. Keep the inset quieter than the emblem; no particles. No scenery, horizon or ground.

COLOR
Subject accents: antique gold (#E2BD6C), dark obsidian (#1B1826) and mystic violet (#7C3AED) facet rim highlights. Preserve the golden frame and dark inset.

DETAILS
Secondary details: blank d12 pentagon facets without any numbers or text.
Interface role: Foundry VTT macro icon for the GM Character Management Panel.
Translate functional descriptors into the visual motif, not text labels.

CONSTRAINTS
Preserve the specified crown, blank d12 and palette; one framed asset only. No numbers on the die, no extra objects, duplicate frame, unintended text, brand logo, watermark or decorative lettering.
```

---

## 7. Relatório de Bugs (`icon_macro_bugs.webp`)

```text
FORM
Create one complete miniature inventory illustration of a small brass clockwork scarab beetle resting beside a rolled parchment scroll sealed with a crimson wax stamp, framed inside one centered hexagonal game UI icon.
Treat the clockwork scarab and sealed scroll as a single readable focal group.

MATERIAL
One regular six-sided golden frame with a narrow illustrated bevel, crisp continuous edges and restrained inner glow. Use the same frame geometry and gold finish across the collection.
Draw the scarab with brushed brass plates and dark steel joints, and the scroll in warm ivory parchment with a matte crimson wax seal.

LIGHTING
Use localized illustrated rim light, controlled gradients and clean dark-to-light separation. Keep highlights crisp along the brass carapace and scroll roll; no emissive magic glow. The gold frame stays visually subordinate.

STYLES
Strictly 2D hand-illustrated Korean system-fantasy manhwa game UI. Solo Leveling (DUBU / REDICE): recognizable silhouettes and graphic shadow masses. Solo Leveling: ARISE: compact inventory composition, not its interface design or 3D finish. No photorealism or 3D rendering.

CAMERA
Straight-on orthographic presentation of the frame, with the scarab and angled scroll arranged cleanly side by side.

FRAME LAYOUT
Square 1:1 canvas. Center the complete hexagonal frame; point-up orientation, matching margins on opposite sides, outer extent approximately 88% of the canvas on its longest axis. Use a consistent thin border, approximately 3% of the canvas width. Fit the scarab and scroll group within approximately 75% of the usable inner hexagon on its longest axis; preserve a visible dark interval from the frame.

RENDER QUALITY
Crisp illustrated edges, deliberate local-color shapes, selective detail and clean tonal separation. Prioritize recognition after downscaling to 64 px and 32 px; keep gear seams simple. No photorealistic surface noise or 3D-rendered finish.

ENVIRONMENT
Dark atmospheric inset within the hexagon, with subdued dark exterior corners outside the gold frame. Keep the inset quieter than the objects; no particles. No scenery, horizon or ground.

COLOR
Subject accents: antique brass (#E2BD6C), cool steel (#94A3B8), ivory parchment and crimson wax (#B91C1C). Preserve the golden frame and dark inset.

DETAILS
Secondary details: clean segmented beetle wings and wax seal ribbon without readable inscriptions.
Interface role: Foundry VTT macro icon for exporting the Bug Report to a Journal.
Translate functional descriptors into the visual motif, not text labels.

CONSTRAINTS
Preserve the specified clockwork scarab, sealed scroll and palette; one framed asset only. No extra objects, duplicate frame, readable words, unintended text, brand logo, watermark or decorative lettering.
```

---

## Verificação G5 (Textual)
- **PASS:** Todas as 7 entradas mantêm exatamente as 11 seções do `OMNI-SYSTEM V2.6.2` (`FORM` → `CONSTRAINTS`), em inglês natural sem placeholders, flags de API ou texto legível inventado.
- **PASS:** Um significado único por ícone, moldura hexagonal dourada padronizada (~88% / borda 3%), escala controlada (60% para `SKILL`/`HUD`, 75–78% para `ITEM`/`EQUIPMENT`) e legibilidade priorizada para 64 px e 32 px.
- **Pendente:** Validação visual após geração no **ChatGPT Imagens 2.6** (proporção `1:1` selecionada na interface).
