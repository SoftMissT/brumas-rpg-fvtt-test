---
title: "OMNI-SYSTEM V2.6.2 - Painel do Mestre V01"
template: "OMNI-SYSTEM"
version: "2.6.2"
engine: "ChatGPT Imagens 2.6"
mode: "HUD"
ratio: "1:1"
created: "2027-01-02"
status: "Vigente - verificação textual G5 PASS; validação visual pendente"
tags:
  - artemis
  - omni-system
  - brumas-rpg
  - gpt-image-2-6
---

# Painel do Mestre — Gestão de Personagem (`icon_macro_gm_panel.webp`)

- **SVG substituído:** `assets/icons/talent-occult.svg`
- **Modo OMNI:** `HUD`
- **Ideia visual:** Coroa dourada de narrador suspensa sobre um dado d12 facetado sem números.
- **Motor e proporção:** ChatGPT Imagens 2.6 · `1:1` (Square)

## Prompt Final (11 Seções · OMNI-SYSTEM V2.6.2)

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

## Verificação G5
- **PASS:** 11 seções na ordem exata (`FORM` → `CONSTRAINTS`), inglês natural, sem placeholders, flags de API ou texto legível inventado.
- **Pendente:** validação visual após geração em 1:1.
