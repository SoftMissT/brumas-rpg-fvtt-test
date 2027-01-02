# Blueprint: módulo `acervo-narrativo` (Foundry VTT v14)

## Premissas
- Módulo Foundry v14, independente do game system. O que depender do system fica no `SystemAdapter`.
- Modo direto: sem git/gh confirmados. Um passo equivale a um PR se houver repositório.
- Nada foi executado no Foundry. API consultada: https://foundryvtt.com/api/v14/ (Context7).

## Decisões
| # | Decisão | Motivo |
|---|---|---|
| D1 | Conteúdo = `JournalEntry` com 1 página de sub-tipo `acervo-narrativo.conteudo` (`documentTypes` + `TypeDataModel`) | Persistência, permissão e exportação já existem no core |
| D2 | Visibilidade = `ownership` do documento, mais a flag `oculto` | Não reinventar permissão |
| D3 | Palco = `Note` na Scene | Ícone nativo; tirar da cena apaga só a Note |
| D4 | Resposta e trecho protegido ficam cifrados (AES-GCM, Web Crypto). Chave em setting `scope: "client"` do Narrador | O Foundry envia os documentos a todos os clientes |
| D5 | Validação só no `game.users.activeGM`, via `CONFIG.queries` + `User#query` | Resposta e contagem de tentativas fora do cliente do jogador |
| D6 | Estado dos puzzles (tentativas, espera, quem resolveu, liberado) fica no documento, sem segredo, escrito só pelo GM ativo | Persistir sem vazar |
| D7 | Trecho protegido, mesmo liberado para a mesa, é sempre entregue por query | Gravar em texto puro quebraria D4 |
| D8 | A query recebe só uuid, id do puzzle e resposta. O Narrador valida remetente, `testUserPermission` e trava pai, e processa em fila | Chamada pelo console e tentativas simultâneas |
| D9 | Saída do Dispositivo é segredo; dados públicos do puzzle vão embaralhados | A ordem das peças não pode entregar a solução |
| D10 | Modelos e puzzles são registries; cada um é um arquivo | Passos paralelos sem conflito |

**Limite conhecido:** D4 protege resposta e trecho protegido. Texto comum, nome, imagens e anotações de um Conteúdo "Oculto" ou "Só narrador" continuam legíveis por quem abrir o console. A interface avisa isso. **Decisão aberta, antes do P2:** cifrar também corpo e anotações de conteúdo restrito (muda o modelo de dados).
**Consequências de D4/D5:** puzzle exige Narrador online; a chave precisa de exportar/importar (troca de navegador, co-GM). Trecho revelado "para cada um" volta por query e não é gravado no documento.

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
  P10-->P9
  P4-->P9
  P5-->P9
  P7-->P9
  P8-->P9
```
Paralelos: P3 com P5; P7 com P8.

## Contexto comum (ler antes de qualquer passo)
- Especificação: o guia da feature "Conteúdos" (salvar no repositório como `docs/guia.md`).
- Diagramas: `fluxo.mmd` e `modulo.mmd`. Decisões: tabela acima. Versão-alvo: Foundry v14.
- Árvore: `module.json`, `scripts/main.mjs` (carrega as áreas), `scripts/{data,services,apps,puzzles,models,crypto}/`, `templates/`, `styles/<area>.css`, `lang/pt-BR.json`, `docs/`.
- Cada modelo e puzzle se registra no próprio arquivo. O P2 já cria os índices com todos os nomes, para os paralelos não editarem os mesmos arquivos.

## Passos
Invariantes de todos: sem IDs fixos; sem segredo em texto puro no world; sem `console.log` fora de flag de debug; console sem erro ao carregar. Rollback geral: desativar o módulo e restaurar o backup do world de teste.

### P1: Spike do que o desenho presume
- Depende de: nenhum. Esforço: forte.
- Contexto: D3, D4 e D5 presumem comportamentos ainda não testados num Foundry v14.
- Tarefas: num world descartável, testar (a) se a Note some para quem não tem ownership; (b) `User#query` do jogador ao Narrador, com timeout e Narrador offline; (c) o que o console do jogador lê de um JournalEntry sem permissão; (d) se `crypto.subtle` existe no acesso usado pela mesa (exige HTTPS ou localhost); (e) como um jogador abre um Conteúdo fixado; (f) o que o handler de query recebe sobre o remetente; (g) clique e botão direito na Note (`activateNote` ou folha própria); (h) canal para abrir, fechar a leitura e guiar a página.
- Verificação: `docs/spike.md` com resultado observado de a até h.
- Saída: D3 a D8 confirmadas ou reescritas neste plano. Rollback: apagar o world.

### P2: Esqueleto e modelo de dados
- Depende de: P1. Esforço: forte.
- Contexto: módulo novo `acervo-narrativo`, Foundry v14, decisões D1 e D2.
- Tarefas: árvore de arquivos e índices; `module.json` (`documentTypes`, `socket` conforme o item h do spike); `ConteudoModel` (modelo, tema, tipo, ícone, cor, tags, fixado, obs, oculto, corpo, puzzles públicos, segredos cifrados, dispositivo, estado dos puzzles); regra de espectador para OBS (um usuário marcado como espectador recebe `ownership` quando a chave está ligada); `ContentService` e `VisibilityService`.
- Verificação: criar, editar, filtrar por nome/tipo/tag e alternar as 4 visibilidades com um usuário jogador.
- Saída: dados persistem após F5.

### P3: Acervo e Palco
- Depende de: P2. Paralelo com: P5. Esforço: padrão.
- Tarefas: lista com busca (ApplicationV2 + Handlebars), criar, menu de ações; `StageService`: enviar para cena, abrir agora, fixar (painel próprio de fixados, sem depender do system), tirar da cena, menu do botão direito; fechar a leitura quando a visibilidade é revogada. "Personagem marcado" vira o usuário dono do personagem.
- Verificação: dois navegadores; cada ação reflete no jogador; tirar da cena mantém o Conteúdo na lista.
- Saída: fluxo "criar, mostrar, ajustar" completo.

### P4: Leitor, editor e prévias
- Depende de: P3. Esforço: forte (define o contrato de modelo).
- Tarefas: contrato `render(conteudo, ctx)`; modelo Padrão; editor ProseMirror com `<page>`, sumário, imagem, quadro do Acervo, Markdown com ajuda e contador de 100 mil; leitura guiada; prévias Narrador, Jogador e OBS; chave "OBS e Espectadores".
- Verificação: texto de 3 páginas navega; prévia Jogador não mostra o que é só do Narrador.
- Saída: contrato documentado em `docs/modelos.md`.

### P5: Cofre de segredos
- Depende de: P2. Paralelo com: P3. Esforço: forte.
- Tarefas: cifrar/decifrar; setting da chave; exportar/importar chave; aviso quando a chave não abre os segredos.
- Verificação: no console do jogador, buscar a resposta de teste em `game.journal` não encontra nada; importar a chave em outro navegador abre.
- Saída: ida e volta sem perda. Rollback: exportar a chave antes de qualquer mudança de formato.

### P6: PuzzleAuthority e 3 tipos
- Depende de: P4 e P5. Esforço: forte.
- Tarefas: query `acervo-narrativo.tentar`; Palavra/código, Sequência e Seleção; um por jogador ou pela mesa; limite, espera, dica; liberar e reiniciar; teste do Narrador não grava; trava aninhada; espera 0 (só o Narrador libera); aceitar sem acento e sem diferenciar maiúsculas; botão Puzzle no editor com formulário, marcador no texto e cifra ao salvar; painel com ver solução, Liberar e Reiniciar; autorização e fila (D8).
- Verificação: certo, errado, limite estourado, Narrador offline, dois jogadores ao mesmo tempo (a segunda tentativa não sobrescreve a primeira).
- Saída: painel mostra quem resolveu e quem está tentando.

### P7: Os outros 7 tipos
- Depende de: P6. Paralelo com: P8. Esforço: padrão.
- Tarefas: Interruptores, Ordenar, Combinar, Girar, Montar, Conectar, Rota, um arquivo cada; aviso quando a solução é igual à posição inicial.
- Verificação: para cada tipo, resolver com mouse e toque.
- Saída: 10 tipos registrados.

### P8: Os outros 11 modelos
- Depende de: P4. Paralelo com: P7. Esforço: padrão. Dividir em 3 PRs: leitura (Livro, Cartão, Pergaminho, Correspondência), documentos (Terminal, Dossiê, Jornal), listas (Galeria, Cronologia, Painel espacial).
- Tarefas: um renderer por modelo; temas; leitura guiada; no Dossiê, cada referência respeita a visibilidade do alvo;
- Verificação: trocar o modelo não apaga o texto; lista vazia mostra instrução em vez de tela vazia.
- Saída: 11 modelos registrados, além do Dispositivo no P10.

### P10: Dispositivo
- Depende de: P6 e P7. Esforço: padrão.
- Contexto: 12º modelo. Baú, mandala, disco cifrador ou painel; cada controle abre um puzzle do texto ou só mostra informação.
- Tarefas: controles posicionáveis na imagem; saída cifrada (D9) entregue por query quando tudo estiver resolvido.
- Verificação: três controles resolvidos mostram a saída; antes disso ela não aparece no console; controle sem puzzle avisa o Narrador.
- Saída: 12 modelos registrados.

### P9: Integração e release
- Depende de: P4, P5, P7, P8, P10.
- Tarefas: `SystemAdapter` para o system da mesa (atalho no menu do personagem e cards de equipamento); mobile/tela estreita; idioma pt-BR; ajuda "?"; manifesto de release.
- Verificação: roteiro completo com Narrador, 2 jogadores e 1 espectador, no system alvo e sem adapter.
- Saída: instala por manifesto num world limpo.

## MVP
P1 a P6: Conteúdo no Palco, modelo Padrão, 4 visibilidades e 3 puzzles.

## Mutações do plano
- 2027-01-02, revisão adversarial: incluídas D6 a D9; Dispositivo separado em P10; P5 antes de P6; requisitos do guia que faltavam distribuídos em P3, P4, P6 e P9.
