<div align="center">

<img src="assets/branding/cover.webp" alt="Brumas RPG para Foundry VTT" width="100%" />

# Brumas RPG para Foundry VTT

**Sistema não oficial do [Brumas RPG](https://brumasrpg.com.br/), o RPG narrativo de d12 criado por Alex "Cardhial" Devillart.**  
*Unofficial Foundry VTT system for [Brumas RPG](https://brumasrpg.com.br/), the narrative d12 tabletop RPG created by Alex "Cardhial" Devillart.*

[![CI](https://github.com/SoftMissT/brumas-rpg-fvtt-test/actions/workflows/ci.yml/badge.svg)](https://github.com/SoftMissT/brumas-rpg-fvtt-test/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/SoftMissT/brumas-rpg-fvtt-test?style=for-the-badge&color=ba35f2&label=Release)](https://github.com/SoftMissT/brumas-rpg-fvtt-test/releases/latest)
[![Foundry VTT](https://img.shields.io/badge/Foundry%20VTT-v14%20--%20v14.999-ff6400?style=for-the-badge&logo=foundryvirtualtabletop&logoColor=white)](https://foundryvtt.com/)
[![License](https://img.shields.io/badge/License-CC%20BY--NC--SA%204.0-e2bd6c?style=for-the-badge)](LICENSE)
[![Languages](https://img.shields.io/badge/Languages-pt--BR%20%7C%20en%20%7C%20es%20%7C%20ja-3b82f6?style=for-the-badge)](lang/pt-br.json)
[![Tests](https://img.shields.io/badge/Tests-199%20passing-22c55e?style=for-the-badge)](tests/)
[![Dice So Nice](https://img.shields.io/badge/Dice%20So%20Nice-Custom%203D%20d12-ffcc3a?style=for-the-badge)](docs/dice-faces.md)
[![Runtime Deps](https://img.shields.io/badge/Runtime%20Deps-Zero%20(ESM)-14121f?style=for-the-badge)](package.json)

<p>
  <a href="#português-brasil">🇧🇷 Português (Brasil)</a> ·
  <a href="#english">🇺🇸 English</a> ·
  <a href="#licensing--credits">📜 Licenciamento & Créditos</a>
</p>

</div>

---

# 🇧🇷 Português (Brasil)

## Instalação (Foundry VTT v14 a v14.999)

**Opção 1: URL do manifesto (recomendado).** No Foundry, vá em **Game Systems → Install System**, cole a URL abaixo em **Manifest URL** e clique em **Install**:

```text
https://github.com/SoftMissT/brumas-rpg-fvtt-test/releases/latest/download/system.json
```

Depois crie um mundo escolhendo **Brumas RPG**. Opcional e recomendado: ative o módulo **Dice So Nice!** para os d12 3D do sistema.

**Opção 2: ZIP.** Baixe `brumas-rpg.zip` em [Releases](https://github.com/SoftMissT/brumas-rpg-fvtt-test/releases/latest) e extraia em `<User Data>/Data/systems/brumas-rpg`. O nome da pasta precisa ser exatamente `brumas-rpg`.

**Opção 3: desenvolvimento.** Crie um link para a pasta do repositório:

```powershell
New-Item -ItemType Junction -Path "<User Data>\Data\systems\brumas-rpg" -Target "D:\caminho\para\brumas-rpg-fvtt-test"
```

> Ao mudar `system.json` (estilos, imagens), reinicie o servidor do Foundry: ele só lê o manifesto na partida.

---

## Primeira entrada no mundo

Na primeira vez que o **Mestre** ou um **jogador** entra no mundo, o sistema mostra uma tela de boas-vindas, uma vez por usuário. Ela explica o papel de cada um e pode ser reaberta pelo botão **Rever boas-vindas** do Grimório.

<div align="center">
  <img src="docs/screenshots/welcome.webp" alt="Tela de boas-vindas do Brumas RPG" width="760" />
</div>

---

## A ficha de personagem (798×928)

Janela de tamanho fixo, no estilo das fichas de D&D: cabeçalho com nome, conceito, ofício, condição, XP e PC; atributos **COR**, **MD** e **ESP** em blocos grandes na lateral; PV, PB e a barra do mundo numa faixa compacta; e abas **Talentos**, **Equip. & Poderes**, **Conhec. & Peculiar.**, **Cartas** e **Diário**. Só a área da aba rola.

<div align="center">
  <img src="docs/screenshots/sheet-talents.webp" alt="Ficha de personagem 798x928" width="560" />
</div>

- **PV (`10 + COR×3`):** barra de 5 cores, pode ficar negativa até a morte em `-10`.
- **PB (`3 + ESP`):** descontado automaticamente nos testes.
- **Barra do mundo:** terceira barra que o Mestre configura (nome, sigla, cor, máximo), para Energia, Cosmo, Sanidade, Mana e o que a mesa precisar.
- **Modo Jogo e Modo Edição:** o jogador evolui pelas regras oficiais; o Mestre libera edição estrutural, ativa o personagem e dá XP e PC pelo **Painel do Mestre**.

---

## O Grimório (tecla `J`)

Aperte **`J`** a qualquer momento para abrir o Grimório em tela cheia. Ele fica sempre abaixo das janelas do Foundry, então fichas, diálogos e diários abrem por cima. `Esc` fecha o Grimório, ou só a janela que estiver por cima dele.

<div align="center">
  <img src="docs/screenshots/hub-rules.webp" alt="Grimório: Livro de Regras" width="100%" />
</div>

| Grupo | Aba | O que faz |
|---|---|---|
| Consulta | **Livro de Regras** | Resumos dos 11 tópicos do Portal BrumasRPG, com busca sem acento, salto por seção e links para os capítulos oficiais. |
| Consulta | **Dificuldade** | Tabela de Dificuldade Atribuída e calculadora (veja abaixo). |
| Mesa | **Diário** | Diários visíveis ao usuário e anotações do personagem. |
| Mesa | **Lore** | Entradas de Lore do mundo, feitas com Diários nativos do Foundry. |
| Mesa | **Missões** | Quadro de missões com objetivos marcáveis. |
| Mesa | **Dossiê** | NPCs, facções, locais e pistas; o Mestre cria o NPC no mundo já ligado ao dossiê. |
| Personagem | **Loja** | `300 XP` por `+1 PC`; Talentos por XP; Conhecimentos por PC; checklist de XP do Mestre. |
| Personagem | **Acervo & Baralho** | Compêndios e **Regras das Cartas** (as 25 cartas por naipe, só com o texto da regra). O baralho e a mão são só dos jogadores. |

### Ferramentas do Mestre

O Mestre cria, edita, esconde e apaga **Lore**, **Missões** e **Dossiê** direto no Grimório. Cada item é **Público** (todos veem) ou **Somente Mestre**. Entradas de Lore ficam numa pasta do sistema e abrem no editor de Diário do Foundry, com imagens e permissões por página.

<div align="center">
  <img src="docs/screenshots/hub-lore.webp" alt="Grimório: Lore" width="100%" />
  <img src="docs/screenshots/hub-missions.webp" alt="Grimório: Missões" width="100%" />
</div>

### Tabela de Dificuldade

A tabela mostra a chance de obter **pelo menos N sucessos** com a quantidade de d12 do jogador (sucesso = `8` a `12`). O Mestre escolhe a dificuldade e os dados, e a célula acende com a chance e uma leitura rápida (de impossível a quase certo). Os valores são calculados por código e conferidos contra a tabela oficial; como na planilha original, ficam truncados em uma casa decimal.

O Mestre também pode **editar o nome e a descrição de cada nível** para montar a tabela da própria mesa. Os jogadores veem a tabela e usam a calculadora, sem editar.

<div align="center">
  <img src="docs/screenshots/hub-difficulty.webp" alt="Grimório: Dificuldade" width="100%" />
</div>

---

## Regras automatizadas

- **Teste de Conflito (d12):** `8–11` = 1 Sucesso; `12` = 1 Sucesso + 1 Moeda da Inspiração; `1` = Falha + 1 Moeda do Caos; todos `1` = Falha Crítica; todos `12` = Sucesso Extraordinário. O diálogo pergunta Vantagens, Desvantagens, Conhecimentos e Pontos de Bônus, e o chat mostra o resultado no layout do bot oficial.
- **Moedas do Destino (máx. 3 de cada):** ao juntar 3, o Mestre dispara o **Evento Caótico** e o jogador o **Evento Inspirador**, com moedas 3D caindo no palco para toda a mesa.
- **Cartas de Ações Extras (5 naipes, um por Talento):** com **3+ sucessos e pelo menos metade dos dados**, o jogador compra uma carta **do naipe do Talento testado**: Combate, Movimento, Sobrevivência, Social ou Oculto. O saque respeita o embaralhamento do baralho daquele naipe.
- **Sigilo da carta:** o Mestre **não mexe em nada das cartas e não vê nada delas**: sem baralho no palco, sem contador, sem botão de embaralhar, recolher ou sacar, sem a mão de ninguém, e os baralhos somem da barra lateral do Foundry. Ele só lê a **regra de cada carta**, no Grimório e na aba Cartas da ficha. Só o dono da ficha vê a face da própria carta; os outros veem apenas a animação do verso e o naipe. O saque roda no navegador do Mestre como automação, sem nada na tela, no chat nem no log. Limite do Foundry: o servidor entrega esses documentos a todos os clientes, então quem abrir o console do navegador (inclusive o Mestre) consegue ler dados de cartas e mãos. O sigilo vale para a interface, não contra quem inspeciona o navegador.

## Compêndios, macros e monitor de bugs

- **9 compêndios:** `talentos` (5), `conhecimentos` (71), `vantagens` (61), `desvantagens` (57), `armas` (16), `armaduras` (9), `escudos` (3), `poderes` (6) e `macros` (7).
- **Monitor de bugs** (`game.brumas.macros.exportBugJournal`): captura erros de execução com data, hora e pilha, remove segredos e grava num Diário exclusivo do Mestre.
- **Idiomas:** português (Brasil), English, Español e 日本語.

<div align="center">
  <img src="assets/coins/chaos-coin-preview.gif" alt="Moeda do Caos 3D" width="96" />
  <img src="assets/coins/inspiration-coin-preview.gif" alt="Moeda da Inspiração 3D" width="96" />
  <img src="assets/cards/card-3d-combat-preview.gif" alt="Carta 3D Combate" width="96" />
  <img src="assets/cards/card-3d-movement-preview.gif" alt="Carta 3D Movimento" width="96" />
  <img src="assets/cards/card-3d-survival-preview.gif" alt="Carta 3D Sobrevivência" width="96" />
  <img src="assets/cards/card-3d-social-preview.gif" alt="Carta 3D Social" width="96" />
  <img src="assets/cards/card-3d-occult-preview.gif" alt="Carta 3D Oculto" width="96" />
</div>

<div align="center">
  <img src="docs/screenshots/cards-3d-showcase.png" alt="5 Cartas 3D em relevo, uma por Talento" width="100%" />
</div>

| Moedas do Destino caindo no palco | Dados d12 do sistema (Dice So Nice) | Painel do Mestre |
| :---: | :---: | :---: |
| ![Moedas no tabletop](docs/screenshots/fx-coin-drop.png) | ![Dados d12](docs/dice-preview.png) | ![Painel do Mestre](docs/screenshots/gm-panel.png) |

---

# 🇺🇸 English

## Installation (Foundry VTT v14 to v14.999)

**Option 1: Manifest URL (recommended).** In Foundry, open **Game Systems → Install System**, paste this URL into **Manifest URL** and click **Install**:

```text
https://github.com/SoftMissT/brumas-rpg-fvtt-test/releases/latest/download/system.json
```

Then create a world and pick **Brumas RPG**. Optional but recommended: enable **Dice So Nice!** for the system's 3D d12s.

**Option 2: ZIP.** Download `brumas-rpg.zip` from [Releases](https://github.com/SoftMissT/brumas-rpg-fvtt-test/releases/latest) and extract it to `<User Data>/Data/systems/brumas-rpg`. The folder name must be exactly `brumas-rpg`.

**Option 3: development.** Link the repository folder:

```powershell
New-Item -ItemType Junction -Path "<User Data>\Data\systems\brumas-rpg" -Target "D:\path\to\brumas-rpg-fvtt-test"
```

> If you change `system.json` (styles, media), restart the Foundry server: it only reads the manifest at startup.

## First visit

The first time the **GM** or a **player** joins the world, a welcome screen appears, once per user. It explains each role and can be reopened with **Rever boas-vindas** in the Grimoire.

## The character sheet (798×928)

A fixed-size window in the style of D&D sheets: header with name, concept, trade, condition, XP and PC; **COR**, **MD** and **ESP** as large blocks on the side; PV, PB and the world bar in one compact strip; tabs for **Talents**, **Gear & Powers**, **Knowledge & Traits**, **Cards** and **Journal**. Only the tab area scrolls.

- **PV (`10 + COR×3`):** 5-colour bar, can go negative down to death at `-10`.
- **PB (`3 + ESP`):** deducted automatically on tests.
- **World bar:** a third bar the GM configures (name, abbreviation, colour, maximum) for Energy, Cosmo, Sanity, Mana and so on.
- **Play Mode and Edit Mode:** players follow the official rules; the GM unlocks structural edits, activates the character and awards XP and PC from the **GM Panel**.

## The Grimoire (`J` key)

Press **`J`** at any time to open the fullscreen Grimoire. It always sits below Foundry windows, so sheets, dialogs and journals open on top of it. `Esc` closes the Grimoire, or only the window above it.

| Group | Tab | What it does |
|---|---|---|
| Reference | **Rulebook** | Summaries of all 11 BrumasRPG Portal topics, with accent-insensitive search, section jumps, and links to the official chapters. |
| Reference | **Difficulty** | The Assigned Difficulty table and a calculator (below). |
| Table | **Journal** | Journals the user can see, plus the character's notes. |
| Table | **Lore** | World lore entries, built on native Foundry Journal Entries. |
| Table | **Missions** | Mission board with checkable objectives. |
| Table | **Dossier** | NPCs, factions, places and clues; the GM can create the NPC in the world already linked to the dossier. |
| Character | **Shop** | `300 XP` for `+1 PC`; Talents with XP; Knowledges with PC; GM XP checklist. |
| Character | **Vault & Deck** | Compendiums and **Card Rules** (all 25 cards by suit, rule text only). The deck and hands belong to the players. |

**GM tools.** The GM creates, edits, hides and deletes **Lore**, **Missions** and **Dossier** entries right in the Grimoire. Each item is **Public** or **GM only**. Lore entries live in a system folder and open in Foundry's own Journal editor, with images and per-page permissions.

**Difficulty table.** It shows the chance of getting **at least N successes** with the player's number of d12 (success = `8` to `12`). The GM picks a difficulty and a dice count, and the matching cell lights up with the chance and a quick reading (from impossible to almost certain). Values are computed in code and checked against the official table; like the original sheet they are truncated to one decimal. The GM can also **edit each level's name and description** to build the table for their own game. Players see the table and use the calculator, without editing.

## Automated rules

- **Conflict Test (d12):** `8–11` = 1 Success; `12` = 1 Success + 1 Inspiration Coin; `1` = Failure + 1 Chaos Coin; all `1` = Critical Failure; all `12` = Extraordinary Success. The dialog asks for Advantages, Disadvantages, Knowledges and Bonus Points, and chat shows the result in the official bot's layout.
- **Destiny Coins (cap 3 each):** at 3, the GM triggers the **Chaotic Event** and the player the **Inspiring Event**, with 3D coins falling across the tabletop for everyone.
- **Extra Action Cards (5 suits, one per Talent):** with **3+ successes and at least half your dice**, the player draws a card **from the suit of the tested Talent**: Combat, Movement, Survival, Social or Occult. Draws respect that suit's shuffle.
- **Card secrecy:** the GM **touches and sees nothing about the cards**: no deck on the tabletop, no counter, no shuffle, recall or draw buttons, no one's hand, and the decks are removed from Foundry's sidebar. The GM only reads each card's **rule text**, in the Grimoire and on the sheet's Cards tab. Only the owner sees the face of their own card; others only see the card-back animation and the suit. Draws run on the GM's browser as automation, with nothing on screen, in chat or in the log. Foundry limit: the server sends those documents to every client, so anyone who opens the browser console (the GM included) can read card and hand data. Secrecy holds for the interface, not against someone inspecting the browser.

## Compendiums, macros and bug monitor

- **9 compendiums:** `talentos` (5), `conhecimentos` (71), `vantagens` (61), `desvantagens` (57), `armas` (16), `armaduras` (9), `escudos` (3), `poderes` (6) and `macros` (7).
- **Bug monitor** (`game.brumas.macros.exportBugJournal`): captures runtime errors with timestamp and stack, redacts secrets and writes to a GM-only Journal.
- **Languages:** Português (Brasil), English, Español and 日本語.

---

## Development and verification

Zero runtime dependencies. Node 22+ is enough (`@foundryvtt/foundryvtt-cli` is dev-only, for compiling the LevelDB packs).

```sh
npm test                     # node tools/validate.mjs && node --test tests/*.test.mjs
npm run validate             # static checks (manifest, templates, 4-language i18n parity)
npm run catalog              # regenerate module/catalog + packs/_source from docs/SISTEMA
node tools/build-codex.mjs    # regenerate module/rules/codex-manual.mjs from docs/manual
npm run packs:compile        # compile packs/_source/<pack> into packs/<pack> (LevelDB)
npm run packs:verify         # verify LevelDB packs match JSON sources
```

---

## Licensing & Credits

> "Este material utiliza as regras e o sistema Brumas RPG, criado por Alex 'Cardhial' Devillart. Este é um material não oficial e não licenciado comercialmente."

- **Rules and intellectual property:** **Alex "Cardhial" Devillart**, Portal BrumasRPG (<https://brumasrpg.com.br/>).
- **Official licensing (Licenciamento Aberto Controlado):** <https://brumasrpg.com.br/licenciamento> (saved in [docs/licenciamento-brumas.md](docs/licenciamento-brumas.md)).
- **Additional official legal documents (PT-BR / EN):**
  - [Commercial License Application](docs/legal/BrumasRPG-Licenca-Comercial-PT-BR-EN.md)
  - [Usage Restrictions](docs/legal/BrumasRPG-Restricoes-de-Uso-PT-BR-EN.md)
  - [Privacy Policy](docs/legal/BrumasRPG-Privacidade-PT-BR-EN.md)
- System code, styles, SVG icons, Blender 3D assets and catalog compilation: original work of this repository under [LICENSE](LICENSE).
