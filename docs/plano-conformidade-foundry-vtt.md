# Plano de Conformidade Foundry VTT (Políticas, Marca e Licenciamento)

> **Baseline analisada:** `brumas-rpg` `v0.0.2` (`main@2dd9836`) · **Data:** 2026-12-25
> **Referências avaliadas:**
>
> - Foundry VTT AI Content Policy (revisão 2026-03-18)
> - Foundry VTT Brand Guidelines (revisão 2022-07-03)
> - Foundry VTT Community Content Kit
> - Foundry VTT End User License Agreement & Limited License for Package Development (v11.293, 2023-03-02)
> - Licenciamento Aberto Controlado do Brumas RPG (`docs/licenciamento-brumas.md`)

---

## 1. Resumo Executivo

| Documento / Regra          | Autopublicação (GitHub / Manifest URL)                                                     | Listagem Oficial (`foundryvtt.com/packages`)                                                                          |
| -------------------------- | ------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------- |
| **AI Content Policy**      | Não vinculante (§1.2)                                                                      | **Bloqueado hoje** (README/marketing, revisão humana de `en.json`, origem dos `back-*.jpg`, ônus da prova em código)  |
| **Brand Guidelines**       | Ajuste mínimo (3× `"Foundry"` no `README.md`)                                              | Ajuste mínimo (3× `"Foundry"` no `README.md`)                                                                         |
| **Community Content Kit**  | Conforme (não usado)                                                                       | Conforme (uso opcional, sem alterar os PNGs)                                                                          |
| **Limited License & EULA** | **Atenção em IP de terceiros** (`docs/SISTEMA/*.md` no git público; textos/artes oficiais) | **Bloqueado sem prova de permissão** para textos dos compêndios e artes oficiais + chaves duplicadas em `system.json` |

---

## 2. Fase 0 Decisão de Canal (Operador)

Antes de executar as fases seguintes, definir o alvo:

- [ ] **Opção A Autopublicação apenas (GitHub Releases + Manifest URL):** executar **Fase 1** e **Fase 2** (parcial: higiene de IP no repo).
- [ ] **Opção B Submissão oficial em `foundryvtt.com/packages`:** executar **Fases 1, 2, 3 e 4** por completo.

---

## 3. Fase 1 Ajustes Técnicos e de Marca (Baixo Esforço, Sem Dependência Externa)

_Obrigatório para qualquer canal._

### 3.1 Brand Guidelines

- [ ] Substituir ocorrências soltas de `"Foundry"` por `"Foundry VTT"` ou `"FVTT"` em `README.md`:
    - Linha 97: `zero Foundry globals` → `zero Foundry VTT globals`
    - Linha 120: `Foundry requires...` → `Foundry VTT requires...`
    - Linha 128: `Restart Foundry...` → `Restart Foundry VTT...`
- [ ] Manter `"title": "Brumas RPG"` em `system.json` (nunca inserir `"Foundry Virtual Tabletop"` no título oficial).

### 3.2 Manifesto (`system.json`)

- [ ] Remover chaves duplicadas `"url"` e `"manifest"` no final de `system.json` (linhas 170–171 hoje sobrescrevem linhas 8–9 e apontam `manifest` para `raw.githubusercontent.com/.../main/system.json` em vez de `releases/latest/download/system.json`).
- [ ] Adicionar bloco `"authors"` em `system.json` (exigido para submissão oficial de pacotes).
- [ ] Corrigir `tools/build-catalog.mjs` para ler a versão dinamicamente de `system.json` (hoje ainda grava `systemVersion: '0.0.1'` nos stats dos compêndios).

### 3.3 Community Content Kit (Opcional)

- [ ] Se desejar exibir o selo comunitário no `README.md` ou banner da página do pacote:
    - Copiar asset original **sem modificações** (ex.: `fvtt-cc-text-sm.png` ou `fvtt-cc-anvil-med.png`) de `FVTT-community-content-kit`.
    - Garantir que o contexto visual não sugira endosso, parceria nem verificação pela Foundry Gaming LLC.

---

## 4. Fase 2 Propriedade Intelectual e Limited License (EULA §8 + Limited License §3)

_Crítico para ambos os canais; bloqueante para listagem oficial._

### 4.1 Repositório público vs. manual oficial

- [ ] Auditar os 19 arquivos em `docs/SISTEMA/*.md` atualmente trackeados no git (incluindo `Brumas RPG - Livro de Regras.md`, listas de Vantagens, Desvantagens e Conhecimentos).
- [ ] Se contiverem cópia substancial do manual oficial sem autorização de redistribuição: remover do rastreamento git (`git rm --cached`) e adicionar `docs/SISTEMA/` ao `.gitignore` (como já ocorre com `brpg.pdf` e `regras.json`), mantendo no repo apenas `docs/rules-digest.md` (síntese técnica) e `docs/licenciamento-brumas.md`.

### 4.2 Permissão expressa do autor do Brumas RPG

- [ ] Contatar **Alex "Cardhial" Devillart** (via canal oficial em `https://brumasrpg.com.br/licenciamento`) solicitando confirmação por escrito para:
    1. Distribuir os 233 Itens nos compêndios (`packs/`) com textos de regras/descrições no Foundry VTT (uso estritamente não comercial).
    2. Redistribuir os 5 versos oficiais de cartas (`assets/cards/back-*.jpg`) e os símbolos dos dados (`assets/dice/`).
    3. Confirmar se as artes `assets/cards/back-*.jpg` são de autoria humana (exigência da AI Content Policy §4.2 para listagem oficial).
- [ ] **Plano B (caso não haja confirmação de autoria humana ou permissão para `back-*.jpg`):** substituir os versos das cartas por arte 100% procedural no Blender (`tools/blender-extra-cards.py`) ou arte humana licenciada.
- [ ] **Plano B (caso não haja permissão para textos completos nos compêndios):** manter a mecânica do sistema e reduzir os compêndios a esqueletos/referências de página sem texto integral do manual.

### 4.3 Licenciamento interno

- [ ] Manter a citação obrigatória do _Licenciamento Aberto Controlado_ em `LICENSE`, `NOTICE.md`, `README.md` e `system.json`.
- [ ] Garantir que `LICENSE` deixe explícito que `CC BY-NC-SA 4.0` cobre exclusivamente o código, estilos, templates e assets originais do repositório nunca o texto/IP do Brumas RPG. _(Já atendido em `LICENSE`, manter intacto.)_

---

## 5. Fase 3 Conformidade com a AI Content Policy (Exigida para `foundryvtt.com/packages`)

### 5.1 O que já está em conformidade

- **Conteúdo improvisado / runtime (§5, §6.7):** nenhuma chamada a LLM/API externa, nem `eval`/`new Function` em `module/**/*.mjs`. Não precisa da categoria `AI Tools`.
- **Áudio (§4.3):** nenhum arquivo de áudio no projeto.
- **3D procedural (§1, §4.2):** moedas (`assets/coins/`) e cartas 3D (`assets/cards/card-3d-*`) são gerados proceduralmente em Blender 5.x (sem modelos generativos/difusão).
- **SVGs (§4.2):** `assets/icons/*.svg` são vetores geométricos simples, tratados como código.

### 5.2 Pendências obrigatórias antes da submissão

- [ ] **Marketing e descrição (§4.5):** reescrever `README.md` e o texto de apresentação no portal `foundryvtt.com` com **redação humana do operador** (sem texto gerado por IA).
- [ ] **Tradução `lang/en.json` (§4.1):**
    - Opção 1: revisar todas as 495 chaves de `lang/en.json` por falante fluente em inglês antes de publicar.
    - Opção 2: remover temporariamente `lang/en.json` da submissão inicial e reintroduzir somente após revisão humana completa.
- [ ] **Labels de UI `lang/pt-br.json` (§4.1):** revisar os textos voltados ao usuário final para assegurar autoria/curadoria humana.
- [ ] **Código e ônus da prova (§4.4, §7):**
    - Garantir domínio prático do operador sobre a arquitetura (`module/rules/`, `module/documents/actor.mjs`, `module/rolls/`, `module/sheets/`, `module/fx/`).
    - A partir daqui, fazer commits menores, incrementais e descritivos (evitar novos mega-commits únicos como `7b5f016`).
- [ ] **Tag `Zero AI` (§6.6):** **NÃO** marcar o pacote como `Zero AI`.

---

## 6. Fase 4 Gate Final Pré-Submissão

Executar antes de abrir o formulário em `foundryvtt.com/packages`:

- [ ] `npm test` verde (validação estática + suíte unitária).
- [ ] `npm run packs:verify` verde nos 9 packs.
- [ ] `system.json` sem chaves duplicadas, com `"authors"`, `"manifest"` apontando para `/releases/latest/download/system.json` e `"download"` batendo com o asset da tag.
- [ ] Conferência do `dist/brumas-rpg.zip`: sem `docs/SISTEMA/`, sem `brpg.pdf`, sem `regras.json`, sem `.blend`/`.blend1` desnecessários (avaliar se `.blend` deve ficar só no repo para enxugar o ZIP de 8,2 MB).
- [ ] QA ao vivo no Foundry VTT (Mestre + **visão de jogador**) instalando via Manifest URL.
- [ ] Registro de evidências (print/e-mail de autorização do autor do Brumas RPG + confirmação de origem humana das artes) guardado fora do repositório público para eventual verificação pela equipe Foundry VTT.
