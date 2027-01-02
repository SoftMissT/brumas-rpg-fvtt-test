---
title: "OMNI-SYSTEM V2.6.2 - Brumas RPG - Escudo V02"
tipo: "prompt"
autor: "ÁRTEMIS"
data: "2027-01-02"
motor: "ChatGPT Imagens 2.6"
aspect_ratio: "1:1"
sujeito: "Brumas RPG - Escudo"
template: "OMNI-SYSTEM V2.6.2 - Biblioteca Universal de Ícones"
version: "2.6.2"
revision: "V02"
mode: "EQUIPMENT"
icon_id: "shield.svg"
referencias:
  - "OMNI-SYSTEM V2.6.2 - Brumas RPG - Escudo V01.md"
  - "SoftMissT/brumas-rpg-fvtt-test - assets/icons/shield.svg"
status: "G5 textual PASS | inspeção do render pendente"
tags: [prompt, artemis, brumas-rpg, omni-system, gpt-image-2-6]
---
# OMNI-SYSTEM V2.6.2 - Brumas RPG - Escudo V02

## Prompt final

```text
FORM
Create one complete miniature inventory illustration of a heater shield built from dark timber and brushed steel with a central iron boss and riveted brass border, framed inside one centered hexagonal game UI icon.
Treat the shield as a single readable focal group, isolated without a wielder. Keep broad shoulders, taper the sides to one downward point and place a single domed boss at center. The one small notch affects only the shield rim.

MATERIAL
One regular six-sided golden frame with a narrow illustrated bevel, crisp continuous edges and restrained inner glow. Use the same frame geometry and gold finish across the collection.
Draw the shield with dark vertical wood grain, one iron boss with a brushed-steel surface finish and riveted brass rim. Keep the frame independent of the motif and confine its faint inner glow to the bevel.

LIGHTING
Use localized illustrated rim light, controlled gradients and clean dark-to-light separation. Catch crisp painted highlights along the boss and brass rim. No emissive magic glow. The gold frame stays visually subordinate.

STYLES
Strictly 2D hand-illustrated Korean system-fantasy manhwa game UI. Solo Leveling (DUBU / REDICE): recognizable silhouettes and graphic shadow masses. Solo Leveling: ARISE: compact inventory composition, not its interface design or 3D finish. I’m the Max-Level Newbie: clearly shaped fantasy weapon design when applicable. Pick Me Up: isolated magical reward motifs against dark fields when applicable. Ufotable: drawn elemental effects only when specified. Use crisp contours, deliberate painted color planes and selective highlights; no photorealism or 3D rendering.

CAMERA
Straight-on orthographic presentation of the frame and shield face.

FRAME LAYOUT
Square 1:1 canvas. Center the complete hexagonal frame. Point-up orientation, matching margins on opposite sides, outer extent approximately 88% of the canvas on its longest axis. Use a consistent thin border, approximately 3% of the canvas width. Fit the shield within approximately 76% of the usable inner hexagon on its longest axis. Preserve a visible dark interval from the frame. Measure the whole group, including every projecting detail. Keep a continuous dark gap on all six sides. Scale the group down uniformly if needed. Never crop, distort or rotate the frame.

RENDER QUALITY
Crisp illustrated edges, deliberate local-color shapes, selective detail and clean tonal separation. Prioritize recognition after downscaling to 64 px and 32 px. Fine ornament must remain subordinate. No photorealistic surface noise or 3D-rendered finish. Drop fine texture before sacrificing the primary silhouette.

ENVIRONMENT
Dark atmospheric inset within the hexagon, with subdued dark exterior corners outside the gold frame. Keep the inset quieter than the symbol. No particles. No scenery, horizon or ground. Keep the entire square opaque, including all exterior corners.

COLOR
Subject accents: dark slate timber (#2D3748), cool steel (#CBD5E1) and antique brass (#E2BD6C). Preserve the golden frame and dark inset.

DETAILS
Secondary details: clean rivets and subtle battle-worn notch on the rim.
Interface role: Foundry VTT Shield item icon.
Translate functional descriptors into the visual motif, not text labels.

CONSTRAINTS
Preserve the specified heater shield and palette. One framed asset only, without any character or hands. No extra objects, duplicate frame, unintended text, brand logo, watermark or decorative lettering. No painted cross, heraldic charge or damage to the outer hexagon. Show the default state without hover, selection, cooldown or rarity markers. No visible text.
```

## G0 · Escopo e precedência

| Fonte | Aplicação |
|---|---|
| A | [Biblioteca Universal de Ícones 2.6.2](https://chatgpt.com/library?file_id=libfile_5f7b441fb1248191b8af72eb782f7042&account_id=personal) · matriz universal, modo EQUIPMENT, bíblia artística e exportador §06. Reconstrução de prompt para criação de um asset. Edição de pixels não se aplica. |
| B | [OMNI-SYSTEM V2.6.2 - Brumas RPG - Escudo V01.md](https://chatgpt.com/library?file_id=libfile_be8836a7e2d48191a2b0ee436671e823&account_id=personal) · a especificação executável fixa motivo, função, escala e paleta. ID documentado `shield.svg`. |
| C | Sem render V01 ou FRAME MASTER visual anexado. Usar a geometria proposta em A e B até comparação com o master. |
| R | [shield.svg](https://github.com/SoftMissT/brumas-rpg-fvtt-test/blob/main/assets/icons/shield.svg) · XML consultado em main, blob `71668b4bd35f390c5062cebc10c8b116a040b3dd96d29c0ed3bf8ff4cbc5ad0b`. Escudo pontudo, cruz violeta e disco. A origem identifica a função anterior. A direção de B rege a substituição. |
| T | T1, T2, T3 em uso. A determina os papéis artísticos. A moldura vem de A. |

## G1/G2 · Pesquisa e aplicação

Consulta em 02/01/2027. As imagens de R1 e T3 foram observadas em miniatura na busca. As páginas textuais foram consultadas separadamente. O registro distingue a fonte de estilo da evidência específica do objeto.

| Chave | Obra e texto | Imagem | Detalhe e limite | Aplicação |
|---|---|---|---|---|
| T1 | Solo Leveling, manhwa, vol. 5, Chugong e DUBU (REDICE STUDIO), [Norma Editorial](https://www.normaeditorial.com/ficha/manga/solo-leveling/solo-leveling-5). autoria também confirmada na edição [Yen Press, vol. 3](https://yenpress.com/titles/9781975336523-solo-leveling-vol-3-comic). | [Página do avanço editorial do vol. 5](https://www.normaeditorial.com/upload/media/lecturas/0001/21/b2e60ade695b04bad9ce51bbff2e6039aa8e8a78.jpeg), aberta e observada integralmente. | Orbe de grande massa arredondada, borda escura e cartão de item com círculo destacado em campo escuro. Extrair apenas hierarquia de valores e legibilidade do círculo. não copiar o Orbe da Avareza, seu fogo, cor, textos ou painel. | FORM, LIGHTING, RENDER QUALITY — contorno principal distinto, massas amplas e contraste. |
| T2 | Solo Leveling: ARISE, Netmarble, [guia oficial Armory](https://guide.netmarble.com/sololv/109). | [Captura do guia, build de desenvolvimento, 2026](https://sgimage.netmarble.com/images/netmarble/sololv/20260507/gnhg1778114370988.png), aberta pelo link da página e observada. | Objetos individualizados e separados por folgas, brilho localizado abaixo de cada objeto. nenhum invade o espaço do vizinho. Não importar pedestais, acabamento 3D, texto, layout de inventário ou raridade. | FRAME LAYOUT — agrupamento único compacto, folga contínua da moldura, sem sobreposição. |
| T3 | [I’m the Max-Level Newbie, edição digital Tappytoon](https://www.tappytoon.com/en/book/im-the-max-level-newbie) | [Miniatura editorial](https://d1ed0vta5mrb00.cloudfront.net/comics/406/thumbnails/2a078d6b-9b38-4c43-8f83-3ff0cb6c969c.jpg) | Lâmina escura com fio claro e guarda dourada separados da mão por contornos precisos. | FORM e MATERIAL · separar planos e junções do equipamento, sem importar personagem ou arma de referência. |
| T4 | Pick Me Up | — | B já resolve o campo de isolamento. | N/A · sem referência adicional. |
| T5 | Kimetsu no Yaiba, ufotable | — | Sem VFX solicitado. | N/A · excluir condicionais de efeito. |
| R1 | [Battle Merchant, escudo de madeira SLD3305](https://swordsswords.com/battle-merchant-wooden-medieval-shield-authentic-knights-protection/) | [Imagem observada](https://cdn11.bigcommerce.com/s-3cqxcmkgmq/images/stencil/1280x1280/products/14338/49964/SLD3305_wbg_01__31504.1743181493.jpg?c=1) | O umbo circular ressalta na face escura que converge para baixo. Manter sua hierarquia sem copiar as travessas metálicas. | FORM, MATERIAL e DETAILS |
| R2 | [Material Design, Icons](https://m1.material.io/style/icons.html), texto consultado. | Diagramas listados, sem reivindicar nova inspeção de pixels dos diagramas. | Área útil e folga protegem o símbolo na redução. a medida específica vem de A, não do Google. | FRAME LAYOUT, RENDER QUALITY — margem contínua e teste futuro em 128/64/32 px. |
| R3 | [OpenAI, Image prompting — GPT Image 2.6](https://developers.openai.com/api/docs/guides/image-prompting?model=gpt-image-2.6), documentação aberta hoje. | TEXTUAL. documentação técnica, não imagem-mestra. | Sujeito, composição, estilo e restrições em linguagem natural. parâmetros separados quando houver API. | Todas as onze seções e configuração externa. |

## D2 · Decisão consolidada

Defesa. Unificar ferro em FORM e aparência de aço em MATERIAL no mesmo umbo. Face frontal e entalhe único na orla interna. Madeira vertical, umbo de ferro com acabamento de aço escovado, latão rebitado. O estado padrão interpreta a ausência de variante interativa. O recorte quadrado mantém os cantos escuros opacos. Não há pedido de recorte transparente.

## G5 · Comparação V01 → V02

| Seção | Evidência e resolução | Resultado textual |
|---|---|---|
| FORM | Defesa. Unificar ferro em FORM e aparência de aço em MATERIAL no mesmo umbo. Face frontal e entalhe único na orla interna. | PASS |
| MATERIAL | Madeira vertical, umbo de ferro com acabamento de aço escovado, latão rebitado. Bisel estreito independente do motivo. | PASS |
| LIGHTING | Realces locais, sem emissão mágica do motivo. Moldura subordinada. | PASS |
| STYLES | T1, T2, T3. Ilustração 2D. Papéis limitados à composição indicada. | PASS |
| CAMERA | Face frontal e entalhe único na orla interna. Hexágono frontal. | PASS |
| FRAME LAYOUT | 1:1, ponta superior, altura externa ≈88%, borda ≈3% da largura. Grupo completo ≈76% do eixo maior interno. Redução uniforme para proteger os seis lados. | PASS |
| RENDER QUALITY | Preservar silhueta antes da textura na redução. | PASS |
| ENVIRONMENT | Interior e cantos escuros, opacidade integral explicitada. | PASS |
| COLOR | Códigos de B preservados em ordem — #2D3748, #CBD5E1, #E2BD6C. | PASS |
| DETAILS | Face frontal e entalhe único na orla interna. Função do Foundry mantida como contexto sem rótulo. | PASS |
| CONSTRAINTS | No painted cross, heraldic charge or damage to the outer hexagon. Estado padrão, sem interface extra, texto ou marca. | PASS |

**G5 textual · PASS.** Onze seções em inglês, um único ícone, sem campos abertos ou parâmetros de API. Anatomia humana e lateralidade corporal N/A. Sem pessoa real ou conteúdo sensível. A auditoria cobre a especificação escrita.

## Motor e parâmetros

ChatGPT Imagens 2.6 · 1:1 · fundo opaco. Destino `shield.webp` sugerido pelo nome do SVG, sem confirmação de ID WebP. Sem alteração no repositório.

**Render não executado.** Verificar proporção, alpha, formato real, moldura e folga contra o master, leitura em 128/64/32 px e integração no Foundry após geração.

<!-- FLUCTLIGHT: OUTGOING HUB -->

> [!info] Navegação
> HUB pai: [[00 - ÁRTEMIS - Índice e Ativadores]]

<!-- FLUCTLIGHT: OUTGOING HUB END -->
