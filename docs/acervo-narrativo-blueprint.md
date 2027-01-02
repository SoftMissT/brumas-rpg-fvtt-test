# Blueprint: Acervo Narrativo dentro do Brumas (Foundry VTT v14)

## Premissas
- Roda **dentro do sistema `brumas-rpg`** (`system.json`, Foundry v14–14.999, verificado 14.371). Não é módulo Foundry separado; pode virar módulo depois.
- Código do Acervo isolado em `scripts/acervo/` (`data/`, `services/`, `apps/`, `puzzles/`, `models/`, `crypto/`, `migration/`, `main.mjs`). `module/brumas.mjs` só faz a ponte fina (`import '../scripts/acervo/main.mjs'`). Templates em `templates/acervo/`, CSS em `styles/acervo-narrativo.css` (declarado em `system.json`), chaves i18n em `lang/*.json` (namespace `BRUMAS.Acervo`).
- **Protótipo já existente** (commit `b73e427`, branch `feat/acervo-narrativo`, sobre `87b5d0c` v0.0.7): setting de mundo `acervo` + painel ApplicationV2 `BrumasAcervoPanelSheet`, 12 skins CSS, puzzle Conectar (parse/ligação/layout), 4 visibilidades só como filtro de UI, sem cifra, validação no cliente. Aproveitar: CSS/skins, parser/mount do Conectar e as lições de runtime (part root única; scroll na part; `prose-mirror` sem `documentUuid`; subtype declarado em `system.json` → `documentTypes` antes de `registerSheet` no 14.369+). O protótipo fica **congelado** até a migração (PM).
- Especificação: `docs/guia.md` (requisitos C/V/M/E/Z/D/L). Diagramas: `docs/fluxo.mmd` e `docs/modulo.mmd`.

## Decisões
| # | Decisão | Motivo |
|---|---|---|
| D1 | Conteúdo = `JournalEntry` com 1 página do subtype `acervo-narrativo.conteudo`, declarado em `system.json` → `documentTypes.JournalEntryPage` + `TypeDataModel` em `scripts/acervo/data/` | Persistência, permissão e exportação já existem no core; subtype de sistema exige declaração no manifesto |
| D2 | Visibilidade = `ownership` do documento, mais a flag `oculto`; "Jogadores selecionados" = ownership por usuário dono do personagem | Não reinventar permissão |
| D3 | Palco = `Note` na Scene | Ícone nativo; tirar da cena apaga só a Note |
| D4 | **Só** resposta, trecho protegido e saída do Dispositivo ficam cifrados (AES-GCM, Web Crypto). Chave em setting `scope: "client"` do Narrador. **Corpo e anotações não são cifrados agora**: sigilo visual, avisado na interface | Documentos vão a todos os clientes; só o Narrador cifra/decifra (localhost/HTTPS; jogador em LAN HTTP não quebra o Cofre) |
| D4b | Todo acesso a corpo e anotações passa por uma única função do `ContentService` (`body(conteudo)` / `annotations(conteudo)`), desde o P2 | Se um dia cifrar o corpo, leitor e editor não mudam; busca e migração ainda darão trabalho |
| D5 | Validação só no `game.users.activeGM`, via `CONFIG.queries` + `User#query` | Resposta e contagem de tentativas fora do cliente do jogador |
| D6 | Estado dos puzzles (tentativas, espera, quem resolveu, liberado) fica no documento, sem segredo, escrito só pelo GM ativo | Persistir sem vazar |
| D7 | Trecho protegido, mesmo liberado para a mesa, é sempre entregue por query | Gravar em texto puro quebraria D4 |
| D8 | A query recebe só uuid, id do puzzle e resposta. O Narrador valida remetente, `testUserPermission` e trava pai, e processa em fila | Chamada pelo console e tentativas simultâneas |
| D9 | Saída do Dispositivo é segredo; dados públicos do puzzle vão embaralhados | A ordem das peças não pode entregar a solução |
| D10 | Modelos e puzzles são registries; cada um é um arquivo | Passos paralelos sem conflito |
| D11 | Código isolado em `scripts/acervo/`; única ponte com o Brumas = `SystemAdapter` (aba no J, menu do personagem, cards) | Pode virar módulo depois sem reescrever o núcleo |
| D12 | Migração do setting `acervo` para `JournalEntry` é passo próprio (`PM`), com backup, idempotência e cutover do J | Risco de perda de dados; o protótipo já está commitado no branch |

**Limite conhecido (D4):** texto comum, nome, imagens e anotações de um Conteúdo "Oculto" ou "Só narrador" continuam legíveis por quem abrir o console; a interface avisa "sigilo visual". Cifrar o corpo depois = trocar a função única de D4b + busca e migração de dados.
**Consequências de D4/D5:** puzzle exige Narrador online; a chave precisa de exportar/importar (troca de navegador, co-GM). Só o Narrador precisa de `crypto.subtle`; trecho revelado "para cada um" volta por query e não é gravado no documento.

## Dependências
```mermaid
flowchart LR
  P1-->P2-->P3-->P4
  P2-->P5
  P4-->P6-->P7
  P3-->P8
  P6-->P8
  P5-->P6
  P6-->P10
  P7-->P10
  P3-->PM
  P5-->PM
  P7-->PM
  P8-->PM
  P10-->P9
  P4-->P9
  P5-->P9
  P7-->P9
  P8-->P9
  PM-->P9
```
Paralelos: P3 com P5; P7 com P8; P10 com PM.

## Contexto comum (ler antes de qualquer passo)
- Especificação: `docs/guia.md` (requisitos da feature "Conteúdos"). Diagramas: `docs/fluxo.mmd` e `docs/modulo.mmd`. Decisões: tabela acima. Versão-alvo: Foundry v14.
- Árvore-alvo:
  - `system.json` — `documentTypes.JournalEntryPage["acervo-narrativo.conteudo"]`, `styles/acervo-narrativo.css`, `esmodules: ["module/brumas.mjs"]`.
  - `module/brumas.mjs` — ponte fina; importa `scripts/acervo/main.mjs`.
  - `scripts/acervo/` — `main.mjs` + `{data,services,apps,puzzles,models,crypto,migration}/`.
  - `templates/acervo/`, `styles/acervo-narrativo.css`, `lang/*.json` (namespace `BRUMAS.Acervo`), `tests/acervo*.test.mjs`, `docs/`.
- Cada modelo e puzzle se registra no próprio arquivo. O P2 já cria os índices com todos os nomes, para os paralelos não editarem os mesmos arquivos.
- Ferramentas que precisam acompanhar a mudança de pasta (no P2): `tools/validate.mjs` (hoje só varre `module/**/*.mjs` para chaves i18n e caminhos de template) e `tests/templates.test.mjs` (hoje só lê `module/sheets/` para actions). O empacotamento de release precisa incluir `scripts/` e `styles/acervo-narrativo.css`.

## Passos
Invariantes de todos: sem IDs fixos; sem segredo em texto puro no world (resposta, trecho protegido e saída do Dispositivo); sem `console.log` fora de flag de debug; console sem erro ao carregar. Rollback geral: reverter o branch/commit e restaurar o backup do world de teste.

### P1: Spike do que o desenho presume
- Depende de: nenhum. Esforço: forte.
- Contexto: D3, D4, D5 e o registro de subtype in-system presumem comportamentos ainda não testados num Foundry v14. Nada foi executado no Foundry para este desenho.
- Tarefas: num world descartável (não no `teste-brumas-rpg`), testar (a) se a Note some para quem não tem ownership; (b) `User#query` do jogador ao Narrador, com timeout e Narrador offline; (c) o que o console do jogador lê de um JournalEntry sem permissão; (d) onde `crypto.subtle` existe — confirmar que **só o GM** precisa (Electron/localhost ou HTTPS; jogador em HTTP na LAN continua jogando); (e) como um jogador abre um Conteúdo fixado; (f) o que o handler de query recebe sobre o remetente; (g) clique e botão direito na Note (`activateNote` ou folha própria); (h) canal para abrir, fechar a leitura e guiar a página; (i) subtype de `JournalEntryPage` declarado no `system.json` + `registerSheet` no 14.371 (subtype precisa estar em `game.documentTypes` antes do registro).
- Verificação: `docs/spike.md` com resultado observado de a até i.
- Saída: D3 a D8 confirmadas ou reescritas neste plano; D1/D2 validadas no 14.371. Rollback: apagar o world.

### P2: Esqueleto e modelo de dados
- Depende de: P1. Esforço: forte.
- Contexto: dentro do Brumas, Foundry v14, decisões D1, D2, D4b, D11 e D12. O protótipo (setting `acervo`) continua respondendo pelo J até PM.
- Tarefas: criar `scripts/acervo/` com índices de modelos/puzzles vazios e `main.mjs`; `system.json` com `documentTypes.JournalEntryPage["acervo-narrativo.conteudo"]`, `styles/acervo-narrativo.css` e ajuste de `module/brumas.mjs`; `ConteudoModel` (modelo, tema, tipo, ícone, cor, tags, fixado, obs, oculto, corpo, anotações, puzzles públicos, segredos cifrados, dispositivo, estado dos puzzles, `legacyId` para a migração); `ContentService` com **acesso único** `body()`/`annotations()` (D4b) + CRUD; `VisibilityService` (ownership + oculto + espectador OBS: um usuário marcado recebe ownership quando a chave está ligada); atualizar `tools/validate.mjs` e `tests/templates.test.mjs` para varrer `scripts/acervo/` e `templates/acervo/`.
- Verificação: criar, editar, filtrar por nome/tipo/tag e alternar as 4 visibilidades com um usuário jogador; dados persistem após F5; `npm test` verde com a nova pasta.
- Saída: dados persistem; leitor/editor ainda não trocados.

### P3: Acervo e Palco
- Depende de: P2. Paralelo com: P5. Esforço: padrão.
- Tarefas: UI própria em `scripts/acervo/apps` + `templates/acervo/` com lista, busca e filtros por nome/tipo/tag (ApplicationV2 + Handlebars), criar (nome e texto obrigatórios), menu de ações; `StageService`: enviar para cena (Note), abrir agora, fixar (painel próprio de fixados, sem depender do system), tirar da cena, menu do botão direito; fechar a leitura quando a visibilidade é revogada. "Personagem marcado" vira o usuário dono do personagem. `SystemAdapter` esqueleto. **Cutover do J só em PM**: até lá o J mantém o painel do protótipo e a UI nova abre por ponto de entrada próprio.
- Verificação: dois navegadores; cada ação reflete no jogador; tirar da cena mantém o Conteúdo na lista.
- Saída: fluxo "criar, mostrar, ajustar" completo na UI nova.

### P4: Leitor, editor e prévias
- Depende de: P3. Esforço: forte (define o contrato de modelo).
- Tarefas: contrato `render(conteudo, ctx)`; modelo Padrão; editor ProseMirror com `<page>`, sumário, imagem, quadro do Acervo, Markdown com ajuda e contador de 100 mil; leitura guiada; prévias Narrador, Jogador e OBS; chave "OBS e Espectadores"; corpo e anotações lidos **só** via `ContentService` (D4b); aviso de "sigilo visual" para conteúdo restrito.
- Verificação: texto de 3 páginas navega; prévia Jogador não mostra o que é só do Narrador.
- Saída: contrato documentado em `docs/modelos.md`.

### P5: Cofre de segredos
- Depende de: P2. Paralelo com: P3. Esforço: forte.
- Contexto: D4 — cifra **só** resposta, trecho protegido e saída do Dispositivo. Corpo e anotações ficam em texto (D4b/D4).
- Tarefas: cifrar/decifrar AES-GCM (Web Crypto) desses três campos; setting `client` da chave do Narrador; exportar/importar chave; aviso quando a chave não abre os segredos.
- Verificação: no console do jogador, buscar a resposta de teste em `game.journal` não encontra nada; importar a chave em outro navegador abre; corpo continua legível no console (esperado e avisado na interface).
- Saída: ida e volta sem perda. Rollback: exportar a chave antes de qualquer mudança de formato.

### P6: PuzzleAuthority e 3 tipos
- Depende de: P4 e P5. Esforço: forte.
- Tarefas: query `acervo-narrativo.tentar` em `CONFIG.queries`, handler no `game.users.activeGM`; Palavra/código, Sequência e Seleção; um por jogador ou pela mesa; limite, espera, dica; liberar e reiniciar; teste do Narrador não grava; trava aninhada; espera 0 (só o Narrador libera); aceitar sem acento e sem diferenciar maiúsculas; botão Puzzle no editor com formulário, marcador no texto e cifra ao salvar; painel com ver solução, Liberar e Reiniciar; autorização e fila (D8); estado no documento (D6); trecho protegido entregue por query (D7).
- Verificação: certo, errado, limite estourado, Narrador offline, dois jogadores ao mesmo tempo (a segunda tentativa não sobrescreve a primeira).
- Saída: painel mostra quem resolveu e quem está tentando.

### P7: Os outros 7 tipos
- Depende de: P6. Paralelo com: P8. Esforço: padrão.
- Tarefas: Interruptores, Ordenar, Combinar (distrações), Girar, Montar (corta a imagem), Conectar (fundo de mapa; reaproveita parser/mount do protótipo), Rota (fundo e caminhos falsos), um arquivo cada; aviso quando a solução é igual à posição inicial.
- Verificação: para cada tipo, resolver com mouse e toque.
- Saída: 10 tipos registrados.

### P8: Os outros 11 modelos
- Depende de: P4. Paralelo com: P7. Esforço: padrão. Dividir em 3 PRs: leitura (Livro, Cartão que vira a cada `#`, Pergaminho, Correspondência envelope/frente/verso/anexos), documentos (Terminal com registros e comandos + `ajuda`, Dossiê com abas/comparação e referências respeitando a visibilidade do alvo, Jornal), listas (Galeria com legenda/verso/zoom/comparação; Cronologia com filtro; Painel espacial com pontos).
- Tarefas: um renderer por modelo no registry (D10), reaproveitando as 12 skins CSS atuais como base visual; tema separado do modelo; cada modelo interpreta `<page>`; trocar o modelo não apaga o texto; leitura guiada; listas próprias de Galeria/Cronologia/Painel.
- Verificação: trocar o modelo não apaga o texto; lista vazia mostra instrução em vez de tela vazia; previews.
- Saída: 11 modelos registrados, além do Dispositivo no P10.

### P10: Dispositivo
- Depende de: P6 e P7. Esforço: padrão.
- Contexto: 12º modelo. Baú, mandala, disco cifrador ou painel; cada controle abre um puzzle do texto ou só mostra informação.
- Tarefas: controles posicionáveis na imagem; saída cifrada (D9) entregue por query quando tudo estiver resolvido; controle só de leitura permitido; controle sem puzzle avisa o Narrador.
- Verificação: três controles resolvidos mostram a saída; antes disso ela não aparece no console.
- Saída: 12 modelos registrados.

### PM: Migração do protótipo (setting `acervo` → JournalEntry)
- Depende de: P3, P5, P7, P8. Paralelo com: P10. Esforço: padrão. Passo próprio, depois do qual o J passa a abrir o Acervo novo.
- Contexto: entradas do protótipo no setting de mundo `acervo` (`b73e427`): `id, name, contentType, visibility (hidden/gmOnly/public/selected), playerIds, icon, systemName, tags, commands, presentation, theme, animation, framing, imageUrl, markerColor, content, puzzle { prompt, pairs }` — sem segredo cifrado (o protótipo não tinha Cofre).
- Tarefas: módulo `scripts/acervo/migration/` idempotente (marca `legacyId`; reexecutar não duplica):
  - backup do setting em JSON exportado/log antes de tocar (sem segredos cifrados ainda);
  - para cada entrada, criar `JournalEntry` + página `acervo-narrativo.conteudo`;
  - mapear `name/contentType/icon/systemName/tags/commands` e `presentation → modelo`, `theme`, `animation`, `framing/imageUrl/markerColor → aparência`;
  - `visibility → ownership + oculto`: `public` → default OBSERVER; `gmOnly` → NONE; `hidden` → NONE + flag `oculto`; `selected` → ownership OBSERVER por usuário em `playerIds`;
  - `puzzle { prompt, pairs }` → puzzle **Conectar** (nós públicos embaralhados; arestas-resposta no Cofre, D4/D9);
  - `obs` (campo morto) descartado; `fixado` e palco vazios (GM envia para cena depois);
  - verificar 1:1 via `ContentService.body()`; então fazer o **cutover**: aba Acervo do J → UI nova, painel antigo desligado, setting mantido só como backup até confirmação;
  - atualizar testes e versão/changelog do sistema.
- Verificação: cópia do world de teste (não o principal): toda entrada migrada 1:1; jogador vê o mesmo que via antes (incluindo `selected` pelo usuário dono do personagem); puzzle Conectar solúvel via query; J abre o Acervo novo; reexecutar não duplica.
- Rollback: restaurar backup do world + reverter commit; setting original preservado até confirmação.

### P9: Integração e release
- Depende de: P4, P5, P7, P8, P10, PM.
- Tarefas: `SystemAdapter` para o Brumas (aba no J, atalho no menu do personagem, cards de equipamento/poder E5); mobile/tela estreita (setas, deslizar, zoom); pt-BR (+ en/es/ja existentes); ajuda "?"; empacotamento de release do sistema incluindo `scripts/` e `styles/acervo-narrativo.css`; bump de versão.
- Verificação: roteiro completo com Narrador, 2 jogadores e 1 espectador no world Brumas; instala por manifesto num world limpo; console sem erros.
- Saída: release do sistema com o Acervo novo.

## MVP
P1 a P6: Conteúdo no Palco, modelo Padrão, 4 visibilidades e 3 puzzles. O protótipo atual segue funcionando até PM.

## Mutações do plano
- 2027-01-02, revisão adversarial: incluídas D6 a D9; Dispositivo separado em P10; P5 antes de P6; requisitos do guia que faltavam distribuídos em P3, P4, P6 e P9.
- 2027-01-02, decisão do operador (branch `feat/acervo-narrativo`, commit `b73e427`): alvo passa a ser **dentro do sistema Brumas** com código isolado em `scripts/acervo/` (D11); **corpo e anotações não são cifrados agora**, só resposta, trecho protegido e saída do Dispositivo, com acesso único via `ContentService` (D4, D4b); migração do setting `acervo` para `JournalEntry` vira passo próprio `PM` (D12); subtype/página e registro de sheet passam para o `system.json`; adicionado `docs/guia.md`.
