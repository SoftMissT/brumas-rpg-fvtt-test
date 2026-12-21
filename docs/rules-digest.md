# Brumas RPG — Rules digest (SPEC for the system bases)

Source of truth: `brpg.pdf` ("BrumasRPG — Livro de Regras", PROVISÓRIO, 22 pages, by Alex "Cardhial" Devillart).
Page numbers below are the PDF's footer numbers. Anything not in the PDF is listed under **Open doubts** and
must NOT be implemented by guessing. `regras.json` / `/api/ai-knowledge` are the same export (identical `topics`)
and are only a cross-check, never a source of new rules.

## 1. The die and the reading of each die (p.4, p.21)

| D12 result | Reading |
|---|---|
| 1 | Failure + 1 Chaos Coin. All dice on 1 => Critical Failure |
| 2–7 | Failure, contributes nothing |
| 8–11 | 1 success |
| 12 | 1 success + 1 Inspiration Coin. All dice on 12 => Extraordinary |

No modifier is applied after the roll; every adjustment changes the NUMBER of dice (p.4).

## 2. Difficulty = successes required (p.6–7)

Basic 1–3, Elevated 4–6, Epic 7–9, Divine 10–12 successes.
Preparation can reduce difficulty by 1, 2 or 3 (small / clear / decisive); never below 1 while risk remains (p.7).

## 3. Building the pool (p.8, p.17–18, p.22)

1. Pick a Talent: its level = number of D12 (levels 1–5).
2. Pick a Skill (Perícia): gets NO dice; it only states the approach and its attribute tag.
3. Knowledge (Conhecimento): +1 die per level (levels 1–5, Iniciante..Mestre), only if it makes sense in the scene.
4. Advantage (Vantagem): +1 to +3 dice. Disadvantage: removes no dice; Narrator raises difficulty / worsens failure.
5. Bonus Points (PB): spending turns the attribute linked to the chosen Skill into extra dice; each point used is spent.
6. Narrator may grant extra dice for a good idea (p.7).

## 4. Result types (p.10–11)

| Result | Condition |
|---|---|
| Extraordinary Success | all dice show 12 |
| Critical Failure | all dice show 1 |
| Success (Êxito) | successes >= difficulty |
| Partial Success | >= 1 success but < difficulty |
| Failure | 0 successes (no die >= 8) |

## 5. Destiny Coins (p.12)

1 Chaos Coin per die on 1; 1 Inspiration Coin per die on 12. Max 3 of each held; at the cap no more of that
type is received. At 3 Chaos the Narrator may trigger a Chaotic Event; at 3 Inspiration the player may trigger an
Inspiring Event; after triggering, the 3 coins are discarded.

## 6. Extra Action Cards (p.13–14) — mechanic DEFERRED, only the trigger is computed

Draw when successes >= 3 AND successes / dice rolled >= 50% (works even on Partial Success). Max 3 cards in hand.
Card list per Talent exists in the PDF; the deck is built by the Narrator. NOT part of the bases.

## 7. Character creation (p.15–19)

- Attributes: COR (Corpo), MD (Mente/Destreza), ESP (Espírito). 5 points to distribute, all of them, each 0–3 at creation.
- PV (Vitality) = 10 + COR×3. PB (Bonus Points) = 3 + ESP. PC (Knowledge Points) = 2, or 3 if MD is 3.
- PV can go negative (Occult cards mention "-10 PV ou menos"): do not clamp at 0.
- Talents: Combate, Movimento, Sobrevivência, Social, Oculto. All start at 1, +3 points to distribute, max +2 in one Talent.
- Knowledge: costs 1 PC per level, +1 die per level, max level 5. Must fit the NT/NF/NS of the setting (NT Tecnologia, NF Fantasia, NS Sociedade).
- Peculiarities (Peculiaridades): Advantages and Disadvantages with a cost; advantage cost is offset by disadvantages of equal cost (example 25/25).
- Trade (Ofício): narrative label only, no mechanics. Starting equipment is agreed with the Narrator.
- Resources and the two coin types (Chaos, Inspiration, 0–3) live on the character.

## 8. XP (p.20)

Award: participated 20, stayed on proposal 40, helped someone safely 50, risked to save 60, epic action 60, best roleplay 40.
Spend: Talent 1→2 150 XP, 2→3 225, 3→4 300, 4→5 450. 1 PC = 300 XP.

## 9. Skills and attribute tags (p.16–17)

Tag value is the attribute usable when Bonus Points are spent; "A or B" means the player picks.
Keys are English (code); names are the PDF's pt-BR.

| Talent | Key | PDF name | Tag |
|---|---|---|---|
| combat | fight | Luta | COR or MD |
| combat | parryBlock | Aparar / Bloqueio | COR |
| combat | weaponTwoHanded | Arma (Duas Mãos) | COR |
| combat | trickery | Artimanha | MD |
| combat | dodge | Esquiva | MD |
| combat | weaponOneHanded | Arma (Uma Mão) | MD |
| combat | aimPrecision | Mira / Precisão | MD |
| combat | breakFree | Desvencilhar | MD |
| movement | climbing | Escalada | COR |
| movement | swimming | Natação | COR |
| movement | leapAcrobatics | Salto / Acrobacia | COR |
| movement | runPursuit | Deslocamento / Corrida | COR |
| movement | drag | Arrasto | COR |
| movement | driveRide | Condução / Montaria | MD |
| movement | stealth | Furtividade | MD |
| movement | initiative | Iniciativa | MD |
| survival | forage | Caça / Coletar Recursos | MD or ESP |
| survival | orientation | Localização / Reconhecimento | MD or ESP |
| survival | shelterCamp | Abrigo / Acampamento | ESP or MD |
| survival | driveRideWild | Condução / Montaria | ESP or MD |
| survival | tracking | Rastrear / Seguir Pistas | ESP or MD |
| survival | firstAid | Primeiros Socorros | ESP or MD |
| survival | ingenuity | Engenhosidade | MD |
| survival | camouflage | Camuflagem | MD |
| survival | keenSenses | Sentidos Aguçados | ESP |
| social | provoke | Provocar / Amedrontar | COR |
| social | intimidate | Inibir / Intimidar | MD |
| social | stealObjects | Roubar / Ocultar Objetos | MD |
| social | silverTongue | Lábia | MD |
| social | disguiseActing | Disfarce / Atuação | MD |
| social | charmReadIntent | Carisma / Analisar Intenção | ESP |
| social | diplomacyPolitics | Diplomacia / Política | ESP |
| social | motivateLead | Motivar / Liderar | ESP or MD |
| occult | persistence | Persistência | COR |
| occult | willResistControl | Vontade / Resistir Controle | MD |
| occult | faith | Confiança / Fé | ESP |
| occult | sanity | Sanidade | ESP |
| occult | conjuration | Conjuração | ESP |
| occult | premonition | Pressentimento | ESP |

## 10. Technical decisions for the bases (Foundry 13.350 – 14.999)

- System id `brumas-rpg`, folder name must equal the id. Version `0.0.1`.
- `compatibility`: `minimum` and `verified` = `"13.350"`, `maximum` = `"14.999"`.
- Document types go in `system.json` `documentTypes`; do NOT create `template.json`.
- Actor type: `character` only. Item types: `knowledge`, `peculiarity`, `equipment` (description only).
  NO weapon / armor / NPC types: the PDF marks them pending or does not define them.
- Data models extend `foundry.abstract.TypeDataModel`; register with `Object.assign(CONFIG.Actor.dataModels, ...)`.
- Schema traps: no `min: 0` on `pv.value`; attributes are NOT hard-capped at 3 in the schema (creation-only limit,
  surface as a soft warning); PC is a spendable pool with an initial value, not purely derived (XP buys more);
  PV max and PB max are derived in `prepareDerivedData`.
- Sheets: ApplicationV2 with `HandlebarsApplicationMixin` (`ActorSheetV2`, `ItemSheetV2`); register via the v13
  namespaced API. Verify every namespaced path against v13 docs; no deprecated globals.
- Rolling: a `Roll` subclass registered in `CONFIG.Dice.rolls`; core term `Nd12cs>=8` gives the success total, per-source
  terms allow future dice colors (Talent / Knowledge / Advantage / Bonus). Count 1s and 12s from the dice results.
- Result classification is a PURE function (no Foundry globals) in `module/rules/`, covered by `node --test` with no
  Foundry stub (a stub once hid a v14 `Die#denomination` bug).
- i18n: keys in English, `lang/en.json` and `lang/pt-br.json` kept in parallel; manifest `lang` for Portuguese is `pt-BR`.
- `tools/validate.mjs` checks: all JSON parses, every manifest path exists, every i18n key used in templates exists
  in both languages. `node --check` on every `.mjs`.
- Do not commit `brpg.pdf` or `regras.json` (rules text is the author's; no licence chosen yet).

## 11. Open doubts (do NOT resolve by guessing)

1. **Survival skill count.** PDF says 8 Skills per Talent (Occult 5) but lists 9 under Survival and 6 under Occult.
   Survival repeats "Condução / Montaria" (also in Movement) and has "Sentidos Aguçados", which does not appear
   anywhere in the Portal export. Table above follows the PDF literally and marks both as doubtful.
2. **Occult has 6 listed, PDF says 5.** Which one is extra?
3. **NPCs.** Not defined in the PDF (the Portal has a "Criando NPCs" topic; out of scope here).
4. **Weapons, Damage, Partial Damage, armor resistance, full Knowledge list, Peculiarity list with costs**: the PDF
   (p.22) itself says these are pending.
5. **Bonus Points exchange.** "Os valores dos Atributos ligados à Perícia se transformam em dados adicionais": does
   1 PB add dice equal to the attribute value? Can several PB be spent in one roll? Implemented as one isolated function.
6. **Extraordinary vs difficulty.** All dice on 12 is Extraordinary even if the success count is below the difficulty?
   Classification precedence in code: all-1s, then all-12s, then Success / Partial / Failure.
7. **"All dice"** for Critical Failure / Extraordinary: assumed to include Knowledge, Advantage and Bonus dice.
8. **Disadvantage magnitude**: the PDF gives no number for the difficulty increase.
9. **Starting PV/PB/PC values**: assumed full (value = max) at creation.
10. **Peculiarity budget**: starting "Pontos de Peculiaridade" total is not stated.
11. **Custom dice colors (p.21)**: four kinds named (Talent, Knowledge, Advantage, Bonus), no colors given.
12. **Knowledge cost reading**: table says Mestre costs 5 PC, text says 1 PC per level; read as "reaching level N costs N PC total".
13. **Licence / redistribution**: Official licensing retrieved from <https://brumasrpg.com.br/licenciamento> (saved in `docs/licenciamento-brumas.md`): **Licenciamento Aberto Controlado** permits non-commercial fan support tools with the mandatory attribution statement (now in `README.md`), while official manuals/texts remain IP of Alex "Cardhial" Devillart and commercial use requires formal authorization.
14. **PC base for MD above 3.** The PDF only covers MD 0–3 ("2, ou 3 com MD 3") and gives attributes no progression
    rule. `module/rules/derived.mjs#pcBase` reads it as MD >= 3 → 3.
15. **Bonus Points in practice.** Spending several PB in one roll is undefined (see 5), so `bonusDiceFromPoints`
    accepts only 0 or 1 point. Spent PB are reported in chat and NOT deducted from the sheet automatically; confirm
    whether they should be.
16. **Several Advantages in one roll.** Each Advantage adds 1–3 dice (p.8); whether several stack is not stated.
    `buildPool` accepts a list (1–3 each); the roll dialog offers a single 0–3 field.
17. **Narrator extra dice (p.6–7).** No number or limit is given, and p.21 names no dice colour for them. Code accepts
    any integer >= 0 as a separate source (`narrator`).
18. **Difficulty above 12.** No tier exists beyond Divine (10–12), e.g. after a Disadvantage raises it (see 8).
    `difficultyTier` returns null; classification still works.
19. **Attribute minimum after creation.** "Nenhum Atributo pode ficar abaixo de 0" is stated for creation (p.15); the
    schema enforces min 0 permanently.
20. **Peculiarity cost sign.** The 25/25 example (p.18) uses positive costs for both kinds; the schema keeps `cost` as
    an integer >= 0 for Advantages and Disadvantages alike.
21. **English terminology.** The PDF is pt-BR only; names in `lang/en.json` are working translations, not official.
22. **Starting values vs attributes (relates to 9).** `pv`/`pb`/`pc` values start at the figures for attributes 0
    (10 / 3 / 2) and are not raised automatically when attributes are set at creation; the sheet shows the derived
    maximum (PV, PB) and initial PC next to each value.
23. **Dice palette images.** Four palette images (black, green, purple, yellow) appeared in the repo root; which colour
    belongs to which dice kind (Talent, Knowledge, Advantage, Bonus) is not stated (see 11). Not used in code.
