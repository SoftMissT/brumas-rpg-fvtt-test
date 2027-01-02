# Spike P1 — Acervo Narrativo in-system (Foundry 14.371)

Executado em 2027-01-02, num world descartável `acervo-spike` (cópia do `teste-brumas-rpg`, removido depois), system `brumas-rpg` 0.0.7, dois clientes: GM em `http://localhost:30000` e Player2 (contexto isolado) no mesmo host; um terceiro contexto abriu `http://192.168.1.65:30000` (LAN HTTP) só para medir o item (d).

Cenário criado no world descartável: `Spike Scene` (ativa), `Spike Publico` (JournalEntry, ownership default 2 = OBSERVER, página com texto), `Spike Secreto` (JournalEntry, ownership default 0 = NONE, página com `SEGREDO-GM-123`), duas `Note` na cena (uma para cada journal, `global: true`), handler de query `spike.ping` registrado no GM.

## Resultado por item

### (a) A Note some para quem não tem ownership?
**Sim, some; e volta ao restaurar.** Com `global: true` na Note:
- Player2: `Publico` → `_canView(game.user) = true`, `isVisible = true`, `visible = true`; `Secreto` → `_canView = false`, `isVisible = false`, `visible = false`.
- Sem `global: true`, as duas Notes ficaram invisíveis para o Player2 (sem token/visão, `canvas.visibility.tokenVision` + fog: `isVisible = false` mesmo para a pública). A visibilidade do placeable combina `_canView` (permissão `LIMITED` da página/entrada) com `global`/fog/visão.
- GM mudou `Spike Publico` para ownership 0 → no Player2 a Note sumiu na hora (`canView=false`, `isVisible=false`); voltou para 2 → reapareceu (`canView=true`, `isVisible=true`), sem reload.

**Consequência:** StageService cria Note com `global: true` para Conteúdo liberado; `gmOnly`/`oculto` (ownership NONE) esconde a Note sozinho. O ícone de "Todos" não deve depender de visão de token.

### (b) `User#query` do jogador ao Narrador, com timeout e Narrador offline
- Player2 tem `game.user.hasPermission("QUERY_USER") = true`; `await game.users.activeGM.query('spike.ping', {...}, { timeout: 4000 })` funcionou.
- **A chamadora também precisa do nome em `CONFIG.queries`**: `User#query` checa `queryName in CONFIG.queries` no cliente de quem chama (erro `User query 'spike.ping' is not registered`). Registrar todas as queries no `init`, em todos os clientes.
- Handler lento (5 s) com `timeout: 1200`: rejeitou com `operation has timed out` em ~1206 ms medidos.
- Alvo inativo (`Player3`): `User [id] is not active` imediato. Com o GM único desconectado, o `activeGM` também fica inativo → cai no mesmo erro/timeout; a UI precisa avisar "puzzle indisponível: Narrador offline".
- A fila de tentativas simultâneas não existe no servidor — tem que ser feita no handler do GM (D8), por `uuid + puzzleId`.

### (c) O que o console do jogador lê de um JournalEntry sem permissão
**Lê tudo.** No cliente do Player2 (inclusive depois de F5):
- `game.journal.get(<id do Spike Secreto>)` devolve a entrada com `ownership.default = 0`; `testUserPermission(game.user, "OBSERVER") = false`, `pages[0].testUserPermission(...) = false` — mas `pages[0].text.content` contém `<p>SEGREDO-GM-123</p>` e o JSON serializado da coleção contém o texto.
- Ou seja, **`ownership` é controle de UI/permissão de interface, não de confidencialidade**. O limite descrito em D4 está certo: nome, texto e anotações de qualquer Conteúdo são legíveis por quem abrir o console. A cifra de resposta/trecho protegido/saída do Dispositivo continua obrigatória (D4).
- No (a) o mesmo vale para Notes: o documento da Note e o `entry` existem no cliente do jogador; só não é desenhado.

### (d) `crypto.subtle` existe no acesso usado pela mesa?
- GM em `http://localhost:30000`: `isSecureContext = true`, `crypto.subtle = true`.
- Player2 em `http://localhost:30000`: `isSecureContext = true`, `crypto.subtle = true`.
- Contexto aberto em `http://192.168.1.65:30000` (LAN HTTP): `isSecureContext = false`, **`crypto.subtle = false`**.
- No desenho só o Narrador cifra/decifra (D4/D5); o jogador só envia resposta em texto via `query`. Então jogador em LAN HTTP continua jogando; o Narrador precisa acessar por localhost/Electron ou HTTPS. O Cofre deve avisar se `crypto.subtle` não existir no cliente do GM.

### (e) Como um jogador abre um Conteúdo fixado
- Player2 lista os JournalEntry observáveis via `game.journal.contents.filter(e => e.testUserPermission(game.user, "OBSERVER"))` e abriu a entry (`entry.sheet.render(true)` → `sheet.rendered = true`). Um painel de fixados pode ser um app próprio do subsistema alimentado por essa lista + flag `fixado`, sem depender de Note nem de cena.
- "Abrir agora": `Journal.show(doc, { users: [player2.id] })` (GM) abriu a janela `Spike Publico` no cliente do Player2 (via socket core `showEntry`). Para abrir o leitor próprio em vez do sheet do JournalEntry, usar o canal `system.brumas-rpg` (item h) e/ou interceptar o sheet.

### (f) O que o handler de query recebe sobre o remetente
Handler: `(queryData, { timeout, user })`.
- `queryData`: o objeto enviado (`{ hello: 'p2' }`).
- `timeout`: o valor passado pela chamadora (4000).
- `user`: documento `User` do remetente resolvido no cliente do GM (`game.users.get(userId)`): `{ id, name, isGM, role, character }`. Player2: `id = zO7SdpdzVireP19K`, `name = Player2`, `isGM = false`, `role = 1`, `character = null` (não havia ator atribuído ao usuário).
- **Consequência:** validar `ctx.user.id`, `game.users.get(ctx.user.id)?.isGM` e `testUserPermission` no GM. "Jogador selecionado (por personagem)" não pode depender de `user.character`: mapear os atores controlados pelo usuário (ownership do Actor) via SystemAdapter/VisibilityService.

### (g) Clique e botão direito na Note
- Duplo clique: `Note#_onClickLeft2` chama `Hooks.call("activateNote", this, options)`. Registrar `Hooks.on("activateNote", (note) => { ...; return false; })` cancela o sheet do JournalEntry (verificado no Player2: hook recebeu `Publico` e nenhuma janela abriu) e abre o leitor próprio.
- **Não há menu de contexto de botão direito de Note no core v14** (NotesLayer não define menu; não achei hook de context options para Note). O botão direito precisa ser do subsistema: `Hooks.on("drawNote", note => ...)` e listener PIXI `pointerdown` com `button === 2` no placeable (`note.eventMode = "static"`, verificado).
- A leitura aberta **não fecha sozinha** quando a visibilidade é revogada (janela `Spike Publico` seguiu aberta no Player2 após ownership → 0); o leitor deve ouvir `updateJournalEntry` (e/ou setting) e fechar se `!entry.testUserPermission(game.user, "OBSERVER")`. A Note, essa sim, some sozinha (item a).

### (h) Canal para abrir, fechar a leitura e guiar a página
- `game.socket.emit("system.brumas-rpg", payload)` foi entregue ao outro cliente (Player2 recebeu `{ test: "system" }`).
- `module.brumas-rpg` (sistema não é módulo) e um nome solto (`brumas-rpg`) **não** foram entregues. Canal do subsistema = `system.brumas-rpg`, com envelope próprio (`{ type, ... }`) e checagem de origem/permissão no receptor.
- O core `Journal.show(doc, { users, force })` (socket `showEntry`) abriu o documento no alvo — útil para "Abrir agora" ou como fallback.
- Fechar/ir para página ficam no mesmo socket `system.brumas-rpg` (`{ type: "open" | "close" | "page", uuid, pageId }`).

### (i) Subtype de `JournalEntryPage` no `system.json` + `registerSheet` no 14.371
Confirmado em teste vivo anterior desta mesma sessão, no mesmo build 14.371: `documentTypes.JournalEntryPage.<subtype>` no `system.json` + `CONFIG.JournalEntryPage.dataModels[<subtype>]` no `init` + `DocumentSheetConfig.registerSheet(foundry.documents.JournalEntryPage, SYSTEM_ID, Sheet, { types: [<subtype>], makeDefault: true })` registrou e renderizou a sheet própria da página (classe `BrumasAcervoSheet` em uso).
- Armadilha do 14.369+ (foundryvtt#14842): o subtype precisa existir em `game.documentTypes` antes do `registerSheet`; declarar no `system.json` resolve.

## Impacto no blueprint
- D3 (Note): ok com `global: true` para conteúdo liberado; some/volta sozinha com ownership; botão direito e menu são nossos (PIXI + `drawNote`).
- D4: confirmado que ownership não protege conteúdo; cifra só de resposta/trecho/saída permanece obrigatória; corpo/anotações são "sigilo visual" de fato.
- D5/D8: query ok; registrar no `init` de todos os clientes; validar `ctx.user`; fila no handler do GM; timeout e "Narrador offline" tratados na UI.
- D6/V3: leitor fecha na revogação por conta própria (`updateJournalEntry`).
- D7: trecho protegido por query (o jogador não pode receber texto puro no doc).
- (d): Cofre exige `crypto.subtle` apenas no cliente do Narrador (localhost/Electron/HTTPS).
- P2/P3: canal `system.brumas-rpg`; "Jogadores selecionados" via atores controlados pelo usuário (não `user.character`).
