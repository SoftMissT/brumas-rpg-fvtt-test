---
title: "OMNI-SYSTEM V2.6.2 - Relatorio de Bugs V01"
template: "OMNI-SYSTEM"
version: "2.6.2"
engine: "ChatGPT Imagens 2.6"
mode: "ITEM"
ratio: "1:1"
created: "2027-01-02"
status: "Vigente - verificação textual G5 PASS; validação visual pendente"
tags:
  - artemis
  - omni-system
  - brumas-rpg
  - gpt-image-2-6
---

# Relatório de Bugs (`icon_macro_bugs.webp`)

- **SVG substituído:** `assets/icons/tool.svg`
- **Modo OMNI:** `ITEM`
- **Ideia visual:** Escaravelho mecânico de latão ao lado de um pergaminho selado com cera carmesim.
- **Motor e proporção:** ChatGPT Imagens 2.6 · `1:1` (Square)

## Prompt Final (11 Seções · OMNI-SYSTEM V2.6.2)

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

## Verificação G5
- **PASS:** 11 seções na ordem exata (`FORM` → `CONSTRAINTS`), inglês natural, sem placeholders, flags de API ou texto legível inventado.
- **Pendente:** validação visual após geração em 1:1.
