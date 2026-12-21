// Building the dice pool. No Foundry stub: module/rules is pure.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  DICE_SOURCES, bonusDiceFromPoints, buildPool, pickTagAttribute, poolFormula
} from "../module/rules/index.mjs";

test("p.8: the Talent level is the number of D12; the Skill adds no dice", () => {
  assert.deepEqual(buildPool({ talentLevel: 3 }), { sources: [{ source: "talent", dice: 3 }], total: 3 });
});

test("p.8 + p.18 + p.7: Knowledge, Advantage, Narrator and Bonus dice are added as separate sources", () => {
  const pool = buildPool({
    talentLevel: 2, knowledgeLevels: [1, 2], advantageDice: [3], narratorDice: 1, bonusDice: 2
  });
  assert.deepEqual(pool.sources, [
    { source: "talent", dice: 2 },
    { source: "knowledge", dice: 3 },
    { source: "advantage", dice: 3 },
    { source: "narrator", dice: 1 },
    { source: "bonus", dice: 2 }
  ]);
  assert.equal(pool.total, 11);
  assert.deepEqual(DICE_SOURCES, ["talent", "knowledge", "advantage", "narrator", "bonus"]);
});

test("p.8: an Advantage adds 1 to 3 dice", () => {
  assert.throws(() => buildPool({ talentLevel: 1, advantageDice: [4] }), RangeError);
  assert.throws(() => buildPool({ talentLevel: 1, advantageDice: [0] }), RangeError);
});

test("p.16 + p.20: Talent levels go from 1 to 5", () => {
  assert.throws(() => buildPool({ talentLevel: 0 }), RangeError);
  assert.throws(() => buildPool({ talentLevel: 6 }), RangeError);
});

test("p.18: Knowledge levels go from 1 to 5", () => {
  assert.throws(() => buildPool({ talentLevel: 1, knowledgeLevels: [6] }), RangeError);
});

test("p.8 + digest §11.5: 1 Bonus Point turns the tagged attribute value into dice", () => {
  assert.equal(bonusDiceFromPoints({ points: 0, attributeValue: 3 }), 0);
  assert.equal(bonusDiceFromPoints({ points: 1, attributeValue: 2 }), 2);
  assert.equal(bonusDiceFromPoints({ points: 1, attributeValue: 0 }), 0);
});

test("p.8 + digest §11.5: spending more than 1 Bonus Point in one roll is undefined and rejected", () => {
  assert.throws(() => bonusDiceFromPoints({ points: 2, attributeValue: 2 }), RangeError);
});

test("p.16: an 'A or B' Skill tag needs the player's choice; a single tag does not", () => {
  assert.equal(pickTagAttribute(["cor"]), "cor");
  assert.equal(pickTagAttribute(["cor", "md"], "md"), "md");
  assert.throws(() => pickTagAttribute(["cor", "md"]), RangeError);
  assert.throws(() => pickTagAttribute(["cor"], "esp"), RangeError);
});

test("p.4 + p.21: formula uses one native success-counting term per source", () => {
  const pool = buildPool({ talentLevel: 3, knowledgeLevels: [2] });
  assert.equal(poolFormula(pool), "3d12cs>=8[talent] + 2d12cs>=8[knowledge]");
});
