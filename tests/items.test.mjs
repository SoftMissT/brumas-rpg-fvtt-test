import test from "node:test";
import assert from "node:assert/strict";

import {
  armorWearTrigger,
  damageFormulaFor,
  effectiveArmorAbsorption,
  knowledgeRequirementStatus,
  partialSuccessMinimum,
  peculiarityBalance,
  resolveAttackRoll,
  wearArmor
} from "../module/rules/items.mjs";
import { RESULT_TYPES } from "../module/rules/result.mjs";

test("partialSuccessMinimum matches official table for difficulties 1..12", () => {
  const expected = [1, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6];
  expected.forEach((min, idx) => {
    assert.equal(partialSuccessMinimum(idx + 1), min);
  });
});

test("resolveAttackRoll follows official Full, Partial, Failure, Critical and Extraordinary damage rules", () => {
  // Sword: full 5, partial 2, DN 3, 4 successes -> Full damage 5 + 4 = 9
  const full = resolveAttackRoll({ dice: [8, 9, 10, 11, 4], difficulty: 3, fullDamage: 5, partialDamage: 2 });
  assert.equal(full.type, RESULT_TYPES.SUCCESS);
  assert.equal(full.rawDamage, 9);

  // Sword: full 5, partial 2, DN 6 (partial min 3), 4 successes -> Partial damage 2 (no successes added)
  const partial = resolveAttackRoll({ dice: [8, 9, 10, 11, 4, 3], difficulty: 6, fullDamage: 5, partialDamage: 2 });
  assert.equal(partial.type, RESULT_TYPES.PARTIAL);
  assert.equal(partial.rawDamage, 2);

  // Weapon: full 6, partial 3, DN 8 (partial min 4), 3 successes -> Failure, 0 damage
  const fail = resolveAttackRoll({ dice: [8, 9, 10, 2, 3], difficulty: 8, fullDamage: 6, partialDamage: 3 });
  assert.equal(fail.type, RESULT_TYPES.FAILURE);
  assert.equal(fail.rawDamage, 0);

  // All 1s -> Critical Failure, 0 damage
  const critFail = resolveAttackRoll({ dice: [1, 1, 1], difficulty: 1, fullDamage: 5, partialDamage: 2 });
  assert.equal(critFail.type, RESULT_TYPES.CRITICAL_FAILURE);
  assert.equal(critFail.rawDamage, 0);

  // All 12s -> Extraordinary, full + successes
  const extra = resolveAttackRoll({ dice: [12, 12, 12], difficulty: 5, fullDamage: 5, partialDamage: 2 });
  assert.equal(extra.type, RESULT_TYPES.EXTRAORDINARY);
  assert.equal(extra.rawDamage, 8);
});

test("Armor absorption drops to 0 when durability reaches 0 (broken)", () => {
  assert.equal(effectiveArmorAbsorption({ absorption: 3, durability: 2 }), 3);
  assert.equal(effectiveArmorAbsorption({ absorption: 3, durability: 0 }), 0);
  assert.deepEqual(wearArmor({ durability: 1 }), { durability: 0, broken: true });
  assert.deepEqual(wearArmor({ durability: 0 }), { durability: 0, broken: true });
});

test("knowledgeRequirementStatus classifies met, partial, and missing levels", () => {
  assert.equal(knowledgeRequirementStatus({ requiredLevel: 2, characterLevel: 2 }), "met");
  assert.equal(knowledgeRequirementStatus({ requiredLevel: 2, characterLevel: 1 }), "partial");
  assert.equal(knowledgeRequirementStatus({ requiredLevel: 2, characterLevel: 0 }), "missing");
  assert.equal(knowledgeRequirementStatus({ requiredLevel: 0, characterLevel: 0 }), "met");
});

test("Ofício ou Classe (Armaduras): raw damage >= 50% of Absorption costs 1 Durability", () => {
  // A=6: raw damage 3 or more wears the armor; 2 does not (example in the rules).
  assert.equal(armorWearTrigger({ absorption: 6, rawDamage: 3 }), true);
  assert.equal(armorWearTrigger({ absorption: 6, rawDamage: 2 }), false);
  assert.equal(armorWearTrigger({ absorption: 9, rawDamage: 5 }), true);
  assert.equal(armorWearTrigger({ absorption: 4, rawDamage: 2 }), true);
  assert.equal(armorWearTrigger({ absorption: 0, rawDamage: 10 }), false);
});

test("p.18: Peculiarity balance (Advantages offset by Disadvantages of equal cost)", () => {
  assert.deepEqual(peculiarityBalance({ advantageCosts: [25], disadvantageCosts: [25] }), {
    advantageTotal: 25,
    disadvantageTotal: 25,
    difference: 0
  });
  assert.deepEqual(peculiarityBalance({ advantageCosts: [35, 20], disadvantageCosts: [25] }), {
    advantageTotal: 55,
    disadvantageTotal: 25,
    difference: 30
  });
  assert.deepEqual(peculiarityBalance({}), { advantageTotal: 0, disadvantageTotal: 0, difference: 0 });
});

test("Ofício ou Classe: catalog damage text normalizes to a Foundry-evaluable formula", () => {
  assert.equal(damageFormulaFor("2d6+1 ou 1d8+1"), "2d6+1");
  assert.equal(damageFormulaFor("1d6 + bônus de COR", { cor: 3 }), "1d6+3");
  assert.equal(damageFormulaFor("2d6 + bônus de COR (corte)", { cor: 2 }), "2d6+2");
  assert.equal(damageFormulaFor("2d4 (+2 para curta distância)"), "2d4");
  assert.equal(damageFormulaFor("2d4 (área pequena)"), "2d4");
  assert.equal(damageFormulaFor("1d8 (contato)"), "1d8");
  assert.equal(damageFormulaFor("1d6-1"), "1d6-1");
  assert.equal(damageFormulaFor("sem dados"), "");
  assert.equal(damageFormulaFor(""), "");
  assert.equal(damageFormulaFor(null), "");
});
