<div align="center">

# Brumas RPG - Foundry VTT System

**Sistema não oficial para Foundry VTT do [Brumas RPG](https://brumasrpg.com.br/), o RPG narrativo D12 criado por Alex "Cardhial" Devillart.**  
*Unofficial Foundry VTT system for [Brumas RPG](https://brumasrpg.com.br/), the narrative D12 tabletop RPG created by Alex "Cardhial" Devillart.*

[![CI](https://github.com/SoftMissT/brumas-rpg-fvtt-test/actions/workflows/ci.yml/badge.svg)](https://github.com/SoftMissT/brumas-rpg-fvtt-test/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/SoftMissT/brumas-rpg-fvtt-test?style=for-the-badge&color=ba35f2&label=Release)](https://github.com/SoftMissT/brumas-rpg-fvtt-test/releases/latest)
[![Foundry VTT](https://img.shields.io/badge/Foundry%20VTT-v14%20--%20v14.999-ff6400?style=for-the-badge&logo=foundryvirtualtabletop&logoColor=white)](https://foundryvtt.com/)
[![License](https://img.shields.io/badge/License-CC%20BY--NC--SA%204.0-e2bd6c?style=for-the-badge)](LICENSE)
[![Languages](https://img.shields.io/badge/Languages-pt--BR%20%7C%20en%20%7C%20es%20%7C%20ja-3b82f6?style=for-the-badge)](lang/pt-br.json)
[![Tests](https://img.shields.io/badge/Tests-140%20passing-22c55e?style=for-the-badge)](tests/)
[![Dice So Nice](https://img.shields.io/badge/Dice%20So%20Nice-Custom%203D%20d12-ffcc3a?style=for-the-badge)](docs/dice-faces.md)
[![Runtime Deps](https://img.shields.io/badge/Runtime%20Deps-Zero%20(ESM)-14121f?style=for-the-badge)](package.json)

<p>
  <a href="#português-brasil">🇧🇷 Português (Brasil)</a> ·
  <a href="#english">🇺🇸 English</a> ·
  <a href="#visual-showcase">🖼️ Visual Showcase</a> ·
  <a href="#licensing--credits">📜 Licenciamento & Créditos</a>
</p>

</div>

---

## Visual Showcase

### Ficha de Personagem - "Grimório Obsidiana" (`798×928`, 5 Abas Jogáveis)
![Ficha de Personagem - Aba Talentos](docs/screenshots/sheet-talents.png)

### Acervo Expansível & Painel do Mestre
| Acervo Expansível com Busca e Abas | Macro Painel do Mestre (Edição, Ativação, XP e PC) |
| :---: | :---: |
| ![Pop-up do Acervo](docs/screenshots/collection-popup.png) | ![Painel do Mestre](docs/screenshots/gm-panel.png) |

### Cartas 3D em Relevo, Moedas do Destino & Dados d12
![5 Cartas 3D em Relevo](docs/screenshots/cards-3d-showcase.png)

| Drop 3D das Moedas no Palco (Toda a Mesa) | Dados Customizados d12 (Dice So Nice) |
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

# 🇧🇷 Português (Brasil)

## Como Instalar no Foundry VTT (v14 a v14.999)

### Opção 1: Instalação via URL de Manifesto (Recomendado)
1. Abra o **Foundry VTT (v14+)** e acesse **Game Systems** -> **Install System**.
2. No campo **Manifest URL** (rodapé da janela), cole a URL abaixo e clique em **Install**:
   ```text
   https://raw.githubusercontent.com/SoftMissT/brumas-rpg-fvtt-test/main/system.json
   ```
3. Crie um novo mundo selecionando **Brumas RPG** como sistema.
4. *(Opcional recomendado)* Instale e ative o módulo **Dice So Nice!** para usar os dados 3D d12 customizados do Brumas RPG.

### Opção 2: Instalação Manual via ZIP (Release)
1. Baixe o arquivo `brumas-rpg.zip` na página de [Releases](https://github.com/SoftMissT/brumas-rpg-fvtt-test/releases/latest).
2. Extraia o conteúdo na pasta `<User Data>/Data/systems/brumas-rpg` (o nome da pasta precisa ser exatamente `brumas-rpg`).
3. Reinicie o Foundry VTT e crie seu mundo.

### Opção 3: Instalação para Desenvolvimento (Link Local)
```powershell
New-Item -ItemType Junction -Path "<User Data>\Data\systems\brumas-rpg" -Target "D:\caminho\para\brumas-rpg-fvtt-test"
```

---

## Guia Rápido do Sistema

### 1. Ficha de Personagem (`798×928`)
- **Identidade & Atributos:** retrato vertical 9:16 (upload local ou link de imagem), medalhões de **COR**, **MD** e **ESP** logo abaixo do retrato, Condição de Vitalidade, Conceito, Ofício, **XP**, badge compacto de **PC** (valor inicial fixo baseado no `MD`), atalho **Loja**, atalho **Grimório (`J`)** e **Painel GM**.
- **Barras de Recurso:**
  - **PV (`10 + COR×3`):** barra com 5 níveis dinâmicos de cor conforme o percentual de vida (pode ficar negativo até morte em `-10 PV`).
  - **PB (`3 + ESP`):** Pontos de Bônus gastos automaticamente nos testes.
  - **Barra de Recurso do Mundo (Configurável pelo Mestre):** 3ª barra totalmente personalizável pelo Mestre (nome, sigla, cor, máximo padrão e ativar/desativar) para adaptar ao cenário (Energia, Cosmo, Sanidade, Mana, Fôlego, etc.).
- **5 Abas Jogáveis:** **Talentos**, **Equip. & Poderes**, **Conhec. & Peculiar.**, **Cartas** e **Diário**.
- **Modo Jogo vs. Modo Edição:** no Modo Jogo, o jogador evolui e joga pelas regras oficiais; o Mestre controla desbloqueio estrutural, ativação, XP e PC pelo **Painel do Mestre**.

### 2. Grimório em Tela Cheia (Tecla `J`)
Pressione **`J`** em qualquer momento na mesa (ou clique no botão **Grimório** na ficha/palco) para abrir a interface em tela cheia com **6 módulos**:
1. **Livro de Regras:** manual oficial completo com **19 capítulos** organizados em 5 partes, busca instantânea sem acento, salto rápido por seção e navegação de página anterior/próxima.
2. **Diário:** lista dos Diários visíveis na mesa + anotações do personagem ativo.
3. **Missões:** quadro de missões da campanha com objetivos marcáveis e controle de visibilidade (**Pública** ou **Somente Mestre**).
4. **Dossiê:** fichas editoriais de NPCs, Facções, Locais e Pistas com filtro, visibilidade e botão para o Mestre **Criar NPC no Mundo** já vinculado ao Dossiê.
5. **Loja de Evolução (XP & PC):**
   - Comprar **+1 PC por 300 XP** (regra oficial).
   - Evoluir **Talentos com XP** (`150 / 225 / 300 / 450 XP`).
   - Evoluir **Conhecimentos com PC** (`1 PC` por nível, até Nível 5 Mestre).
   - **Checklist Oficial de XP da Sessão (GM):** concessão rápida de `20 / 40 / 50 / 60 / 60 / 40 XP` + configuração da **Barra de Recurso do Mundo**.
6. **Acervo & Baralho:** acesso rápido a todos os compêndios e controles do baralho de Cartas de Ações Extras.

### 3. Testes de Conflito, Moedas do Destino & Cartas de Ações Extras
- **Sistema d12:** `8–11` = 1 Sucesso; `12` = 1 Sucesso + 1 Moeda da Inspiração; `1` = Falha + 1 Moeda do Caos; todos `1` = Falha Crítica; todos `12` = Sucesso Extraordinário.
- **Moedas do Destino (máx. 3 de cada):** ao juntar 3, o Mestre dispara **Evento Caótico** e o Jogador dispara **Evento Inspirador**, exibindo moedas 3D caindo no palco para toda a mesa.
- **Cartas de Ações Extras (5 Baralhos por Talento):** com **3+ sucessos e >= 50% de aproveitamento** (mesmo em Sucesso Parcial), o jogador ganha o direito de sacar uma carta do **baralho daquele Talento** (Combate, Movimento, Sobrevivência, Social ou Oculto).
  - O baralho físico animado fica no canto esquerdo do palco; ao comprar, **apenas o dono da ficha vê a face** (sigilo absoluto), enquanto todos os outros jogadores e o Mestre veem a animação 3D do verso no palco.

### 4. Compêndios, Macros & Monitor Automático de Bugs
- **9 Compêndios:** `talentos` (5), `conhecimentos` (71), `vantagens` (61), `desvantagens` (57), `armas` (16), `armaduras` (9), `escudos` (3), `poderes` (6) e `macros` (7).
- **Monitor Automático de Bugs (`game.brumas.macros.exportBugJournal`):** captura automaticamente erros de runtime/hooks com data, hora e pipeline de stack, faz sanitização de segredos e grava automaticamente em um Jornal exclusivo do Mestre (`auto-flush`).

### 5. Idiomas Suportados
- Português (Brasil) (`pt-BR`)
- English (`en`)
- Español (`es`)
- 日本語 (`ja`)

---

# 🇺🇸 English

## How to Install in Foundry VTT (v14 to v14.999)

### Option 1: Install via Manifest URL (Recommended)
1. Open **Foundry VTT (v14+)** and go to **Game Systems** -> **Install System**.
2. Paste the URL below into **Manifest URL** at the bottom and click **Install**:
   ```text
   https://raw.githubusercontent.com/SoftMissT/brumas-rpg-fvtt-test/main/system.json
   ```
3. Create a new World selecting **Brumas RPG** as the game system.
4. *(Recommended)* Install and enable **Dice So Nice!** for the custom 3D d12 textures and official colorsets.

### Option 2: Manual ZIP Install (Release)
1. Download `brumas-rpg.zip` from the [Latest Release](https://github.com/SoftMissT/brumas-rpg-fvtt-test/releases/latest).
2. Extract it into `<User Data>/Data/systems/brumas-rpg` (the folder name must match the system id `brumas-rpg`).
3. Restart Foundry VTT and launch your world.

### Option 3: Local Development Link
```powershell
New-Item -ItemType Junction -Path "<User Data>\Data\systems\brumas-rpg" -Target "D:\path\to\brumas-rpg-fvtt-test"
```

---

## System Guide

### 1. Character Sheet (`798×928`)
- **Identity & Attributes:** vertical 9:16 portrait (local file or URL), sculpted **COR / MD / ESP** medallions right below the portrait, Vitality Condition badge, Concept, Trade, **XP**, compact read-only **PC** pill (derived from `MD` at creation), **Shop** shortcut, **Grimoire (`J`)** button and **GM Panel**.
- **Resource Bars:**
  - **PV (`10 + COR×3`):** 5-tier dynamic color health bar (supports negative PV down to death at `-10 PV`).
  - **PB (`3 + ESP`):** Bonus Points automatically deducted on Conflict Tests.
  - **GM-Configurable World Resource Bar:** 3rd bar customizable per world by the GM (enabled toggle, name, abbreviation, color theme, default max) for Energy, Cosmo, Sanity, Mana, Stamina, etc.
- **5 Playable Tabs:** **Talents**, **Gear & Powers**, **Knowledge & Traits**, **Cards**, and **Journal**.
- **Play Mode vs. Edit Mode:** players follow official rules in Play Mode while the GM controls structural edits, activation, XP and PC through the **GM Panel** macro.

### 2. Fullscreen Grimoire Hub (`J` Keybinding)
Press **`J`** at any time to open the fullscreen hub with **6 modules**:
1. **Rulebook:** complete **19-chapter** Brumas RPG manual grouped into 5 parts, accent-insensitive full-text search, in-chapter section jump pills, and previous/next chapter navigation.
2. **Journal:** world Journal Entries visible to the user plus active character notes.
3. **Missions:** campaign mission board with toggleable objectives and visibility control (**Public** or **GM Only**).
4. **Dossier:** editorial cards for NPCs, Factions, Locations and Clues, plus a GM **Create World NPC** workflow linked straight to the Dossier.
5. **Evolution Shop (XP & PC):**
   - Buy **+1 PC for 300 XP**.
   - Upgrade **Talents with XP** (`150 / 225 / 300 / 450 XP`).
   - Upgrade **Knowledges with PC** (`1 PC` per rank, up to Level 5 Master).
   - **GM Session XP Checklist:** 1-click official XP awards (`20 / 40 / 50 / 60 / 60 / 40 XP`) + **World Resource Bar** settings.
6. **Vault & Deck:** compendium launchers and Extra Action Deck controls.

### 3. Conflict Tests, Destiny Coins & Extra Action Cards
- **d12 Core:** `8–11` = 1 Success; `12` = 1 Success + 1 Inspiration Coin; `1` = Failure + 1 Chaos Coin; all `1` = Critical Failure; all `12` = Extraordinary Success.
- **3D Destiny Coins (cap 3 each):** GM triggers **Chaotic Events**; Players trigger **Inspiring Events**, broadcasting 3D spinning coins across the tabletop to every connected client.
- **Extra Action Cards (5 Per-Talent Shuffled Decks):** scoring **3+ successes and >= 50%** (even on Partial Success) earns a card draw from **that Talent's shuffled deck** (Combat, Movement, Survival, Social or Occult).
  - The animated 3D stack sits on the left side of the stage; **only the owning player ever sees the card face**, while the GM and other players see the 3D card-back animation on the tabletop.

### 4. Compendiums, Macros & Auto-Flush Bug Monitor
- **9 Compendium Packs:** 233 official items across Talents, Knowledges, Advantages, Disadvantages, Weapons, Armors, Shields, Powers + 7 GM/Utility Macros.
- **Automatic Bug Monitor (`game.brumas.macros.exportBugJournal`):** captures runtime/hook errors with timestamp and stack pipeline, redacts sensitive tokens, and auto-flushes to a GM-only Journal.

---

## Development & Verification

Zero runtime dependencies. Node 22+ is sufficient (`@foundryvtt/foundryvtt-cli` is dev-only for LevelDB pack compilation).

```sh
npm test                     # node tools/validate.mjs && node --test tests/*.test.mjs
npm run validate             # static checks (manifest, templates, 4-language i18n parity)
npm run catalog              # regenerate module/catalog + packs/_source from docs/SISTEMA
node tools/build-codex.mjs   # regenerate module/rules/codex-manual.mjs from docs/SISTEMA
npm run packs:compile        # compile packs/_source/<pack> into packs/<pack> (LevelDB)
npm run packs:verify         # verify LevelDB packs match JSON sources
```

---

## Licensing & Credits

> "Este material utiliza as regras e o sistema Brumas RPG, criado por Alex 'Cardhial' Devillart. Este é um material não oficial e não licenciado comercialmente."

- **Rules & Intellectual Property:** **Alex "Cardhial" Devillart** - Portal BrumasRPG (<https://brumasrpg.com.br/>).
- **Official Licensing (Licenciamento Aberto Controlado):** <https://brumasrpg.com.br/licenciamento> (saved in [docs/licenciamento-brumas.md](docs/licenciamento-brumas.md)).
- System code, styles, SVG icons, Blender 3D assets and catalog compilation: original work for this repository under [LICENSE](LICENSE).
