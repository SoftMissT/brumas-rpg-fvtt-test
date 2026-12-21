// Talent Items (embedded on characters) and Knowledge PC upgrade rules.
// Pure module: no Foundry stub needed.
import test from "node:test";
import assert from "node:assert/strict";
import {
  CREATION_TALENT_MAX,
  CREATION_TALENT_POINTS,
  TALENT_KEYS,
  TALENT_LEVEL_MAX,
  TALENT_LEVEL_MIN,
  defaultTalent,
  isTalentKey,
  talentCreationWarnings,
  talentDropStatus
} from "../module/rules/talents.mjs";
import {
  KNOWLEDGE_PC_COST,
  canUpgradeKnowledge,
  knowledgeUpgradeCost
} from "../module/rules/knowledge.mjs";

test("p.4 + p.16: the 5 Talent keys in sheet order, levels 1..5", () => {
  assert.deepEqual(TALENT_KEYS, ["combat", "movement", "survival", "social", "occult"]);
  assert.equal(TALENT_LEVEL_MIN, 1);
  assert.equal(TALENT_LEVEL_MAX, 5);
  for (const key of TALENT_KEYS) {
    assert.equal(isTalentKey(key), true);
    assert.deepEqual(defaultTalent(key), { key, level: 1 });
  }
  assert.equal(isTalentKey("charisma"), false);
  assert.equal(isTalentKey(""), false);
  assert.throws(() => defaultTalent("charisma"), RangeError);
});

test("Talents are unique Items per key on a character sheet (drop resolution)", () => {
  assert.equal(talentDropStatus({ key: "combat", existingKeys: [] }), "add");
  assert.equal(talentDropStatus({ key: "social", existingKeys: ["combat", "social"] }), "duplicate");
  assert.equal(talentDropStatus({ key: "charisma", existingKeys: [] }), "unknown");
  assert.equal(talentDropStatus({ key: undefined, existingKeys: [] }), "unknown");
});

test("p.16: soft creation warnings for Talents (total 8, max 3 in one Talent)", () => {
  assert.equal(CREATION_TALENT_POINTS, 8);
  assert.equal(CREATION_TALENT_MAX, 3);
  // Specialist moderate: Combate 3, Movimento 2, others 1 = 8
  assert.deepEqual(talentCreationWarnings({ levels: { combat: 3, movement: 2, survival: 1, social: 1, occult: 1 } }), []);
  // Generalist: 2,2,2,1,1 = 8
  assert.deepEqual(talentCreationWarnings({ levels: { combat: 2, movement: 2, survival: 2, social: 1, occult: 1 } }), []);
  // Missing map counts as 1 each (total 5 -> warning)
  assert.deepEqual(talentCreationWarnings({ levels: {} }), [{ code: "creationTotal", total: 5 }]);
  // All 3 points in one Talent: total 8 but above the creation max of 3
  assert.deepEqual(talentCreationWarnings({ levels: { combat: 4, movement: 1, survival: 1, social: 1, occult: 1 } }), [
    { code: "aboveCreationMax", talent: "combat", value: 4 }
  ]);
});

test("p.18: Knowledge levels cost 1 PC each; no upgrade at max level or without PC", () => {
  assert.equal(KNOWLEDGE_PC_COST, 1);
  assert.equal(knowledgeUpgradeCost(1), 1);
  assert.equal(knowledgeUpgradeCost(4), 1);
  assert.equal(knowledgeUpgradeCost(5), null);
  assert.deepEqual(canUpgradeKnowledge({ currentLevel: 1, pc: 1 }), { allowed: true, cost: 1, remainingPc: 0 });
  assert.deepEqual(canUpgradeKnowledge({ currentLevel: 2, pc: 0 }), { allowed: false, cost: 1, remainingPc: 0 });
  assert.deepEqual(canUpgradeKnowledge({ currentLevel: 5, pc: 3 }), { allowed: false, cost: null, remainingPc: 3 });
});
