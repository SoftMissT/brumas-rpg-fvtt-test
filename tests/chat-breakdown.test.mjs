// Chat card in the official bot layout: counts, die chips by source and no roll formula.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { classifyResult, diceGroupsFromTerms, faceKind, tallyFaces } from "../module/rules/result.mjs";
import { poolSummary } from "../module/rules/conflict.mjs";
import { dieIcon, rollBreakdownView } from "../module/rolls/roll-breakdown.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (file) => readFileSync(join(ROOT, file), "utf8");
const term = (flavor, faces) => ({ options: { flavor }, results: faces.map((result) => ({ result, active: true })) });

// Official example: Talento 8,3,1 / Conhecimento 11,8 / Vantagens 8,4,12.
const EXAMPLE_TERMS = [term("talent", [8, 3, 1]), term("knowledge", [11, 8]), term("advantage", [8, 4, 12])];
const EXAMPLE_FACES = [8, 3, 1, 11, 8, 8, 4, 12];

test("tallyFaces: official example gives Sucessos 5 | Falhas 2, Críticos 1 | Extraordinários 1", () => {
  assert.deepEqual(tallyFaces(EXAMPLE_FACES), { successes: 5, failures: 2, criticals: 1, extraordinaries: 1 });
  assert.deepEqual(tallyFaces([]), { successes: 0, failures: 0, criticals: 0, extraordinaries: 0 });
  assert.throws(() => tallyFaces([0]), RangeError);
  assert.throws(() => tallyFaces([13]), RangeError);
});

test("tallyFaces agrees with classifyResult on the number of successes (12 counts as a success)", () => {
  for (const faces of [EXAMPLE_FACES, [12, 12, 1], [2, 3, 7], [8], [1, 1, 1, 9]]) {
    const { successes, failures, criticals } = tallyFaces(faces);
    assert.equal(successes, classifyResult({ dice: faces, difficulty: 1 }).successes, `faces ${faces}`);
    assert.equal(successes + failures + criticals, faces.length, "each die is counted once in S/F/C");
  }
});

test("faceKind follows the custom dice faces (1 skull, 2-7 blank, 8-11 success, 12 bolt)", () => {
  assert.equal(faceKind(1), "critical-failure");
  for (const face of [2, 3, 4, 5, 6, 7]) assert.equal(faceKind(face), "failure");
  for (const face of [8, 9, 10, 11]) assert.equal(faceKind(face), "success");
  assert.equal(faceKind(12), "extraordinary");
  assert.throws(() => faceKind(13), RangeError);
});

test("diceGroupsFromTerms groups faces by the source flavor of each term, skipping discarded dice", () => {
  const terms = [...EXAMPLE_TERMS, { options: { flavor: "bonus" }, results: [{ result: 9, active: false, discarded: true }] }];
  assert.deepEqual(diceGroupsFromTerms(terms), [
    { source: "talent", faces: [8, 3, 1] },
    { source: "knowledge", faces: [11, 8] },
    { source: "advantage", faces: [8, 4, 12] }
  ]);
});

test("poolSummary always lists Talento, Conhecimento, Vantagens and Bônus; Narrador only when present", () => {
  const pool = { sources: [{ source: "talent", dice: 3 }, { source: "knowledge", dice: 2 }, { source: "advantage", dice: 3 }], total: 8 };
  assert.deepEqual(poolSummary(pool), [
    { source: "talent", dice: 3 },
    { source: "knowledge", dice: 2 },
    { source: "advantage", dice: 3 },
    { source: "bonus", dice: 0 }
  ]);
  const withNarrator = { sources: [...pool.sources, { source: "narrator", dice: 1 }], total: 9 };
  assert.deepEqual(poolSummary(withNarrator).at(-1), { source: "narrator", dice: 1 });
});

test("rollBreakdownView builds the bot blocks: summary, Total, counts and colored chips by source", () => {
  const pool = { sources: [{ source: "talent", dice: 3 }, { source: "knowledge", dice: 2 }, { source: "advantage", dice: 3 }], total: 8 };
  const view = rollBreakdownView({ diceTerms: EXAMPLE_TERMS, pool, labelFor: (source) => `L:${source}` });
  assert.equal(view.totalDice, 8);
  assert.deepEqual(view.summary.map((row) => `${row.label} ${row.dice}`), ["L:talent 3", "L:knowledge 2", "L:advantage 3", "L:bonus 0"]);
  assert.deepEqual(view.tally, { successes: 5, failures: 2, criticals: 1, extraordinaries: 1 });
  assert.deepEqual(view.groups.map((group) => group.source), ["talent", "knowledge", "advantage"]);
  assert.deepEqual(view.groups[0].dice.map((die) => [die.value, die.kind]), [[8, "success"], [3, "failure"], [1, "critical-failure"]]);
  // Icons: dark symbols on bright dice, light symbols on the black Knowledge dice; blank failures have none.
  assert.equal(view.groups[0].dice[0].icon, "systems/brumas-rpg/assets/dice/labels/success.png");
  assert.equal(view.groups[0].dice[1].icon, null);
  assert.equal(view.groups[1].dice[0].icon, "systems/brumas-rpg/assets/dice/labels-light/success.png");
  assert.equal(view.groups[2].dice[2].icon, "systems/brumas-rpg/assets/dice/labels/extraordinary.png");
  assert.equal(dieIcon("narrator", "success"), "systems/brumas-rpg/assets/dice/labels/success.png");

  const armor = rollBreakdownView({
    diceTerms: [term("talent", [9, 2])],
    pool: { sources: [{ source: "talent", dice: 2 }], total: 2 },
    labelFor: () => "Durabilidade",
    fullSummary: false
  });
  assert.deepEqual(armor.summary, [{ source: "talent", dice: 2, label: "Durabilidade" }]);
});

test("chat cards: no roll formula or roll HTML, bot blocks via the shared partial, coin text fixed", () => {
  for (const file of ["templates/chat/conflict-roll.hbs", "templates/chat/attack-roll.hbs"]) {
    const source = read(file);
    assert.doesNotMatch(source, /rollHTML|damageRollHTML|\{\{\{/, `${file}: raw roll HTML must not be rendered`);
    assert.match(source, /\{\{> "systems\/brumas-rpg\/templates\/chat\/parts\/roll-breakdown\.hbs"\}\}/);
    assert.match(source, /\{\{successTitle\}\}/);
    assert.match(source, /brumas-chat-portrait/);
    assert.match(source, /BRUMAS\.Roll\.coinsApplied/);
    assert.match(source, /data-brumas-claim-card/, `${file}: keeps the earned-card banner`);
    assert.match(source, /\{\{#if bonusLine\}\}/, `${file}: keeps the Bonus Point line`);
  }
  const partial = read("templates/chat/parts/roll-breakdown.hbs");
  for (const key of ["totalDice", "resultBlock", "successes", "failures", "criticals", "extraordinaries", "diceRolled", "difficultyShort"]) {
    assert.match(partial, new RegExp(`BRUMAS\\.Roll\\.${key}`), `partial shows ${key}`);
  }
  assert.match(partial, /brumas-die brumas-die--\{\{kind\}\}/);
  assert.match(partial, /<span class="brumas-die-value">\{\{value\}\}<\/span>/, "the numeric value is always visible");

  const actor = read("module/documents/actor.mjs");
  assert.doesNotMatch(actor, /\.render\(\)/, "no roll.render() into the chat content");
  assert.match(actor, /roll\.toMessage\(/, "the Roll stays attached to the message (Dice So Nice)");

  for (const lang of ["lang/pt-br.json", "lang/en.json", "lang/es.json", "lang/ja.json"]) {
    const roll = JSON.parse(read(lang)).BRUMAS.Roll;
    assert.equal(roll.coinsNotApplied, undefined, `${lang}: stale "not applied" text removed`);
    assert.ok(roll.coinsApplied);
  }
  assert.equal(JSON.parse(read("lang/pt-br.json")).BRUMAS.Roll.coinsApplied, "Aplicadas à ficha automaticamente (máx. 3 de cada).");

  const css = read("styles/brumas.css");
  const portraitBlock = css.match(/\.brumas-chat\s+\.brumas-chat-portrait\s*\{[^}]*\}/);
  assert.ok(portraitBlock, "chat portrait CSS rule exists");
  assert.match(portraitBlock[0], /object-fit:\s*cover/, "chat portrait uses object-fit: cover");
  assert.match(portraitBlock[0], /object-position:\s*top\s+center/, "chat portrait anchors to top center so vertical portraits keep the head visible");
});
