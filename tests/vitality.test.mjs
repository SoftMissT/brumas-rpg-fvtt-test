import test from "node:test";
import assert from "node:assert/strict";

import {
  effectiveDifficulty,
  pjVitalityCondition,
  treatmentRequirements
} from "../module/rules/vitality.mjs";

test("PJ Vitality conditions match official COR 0..3 table and negative PV thresholds", () => {
  // COR 2 (max 16)
  assert.deepEqual(pjVitalityCondition({ pv: 16, pvMax: 16, cor: 2 }), { key: "healthy", dnModifier: 0, incapacitated: false, dead: false });
  assert.deepEqual(pjVitalityCondition({ pv: 9, pvMax: 16, cor: 2 }), { key: "bruised", dnModifier: 0, incapacitated: false, dead: false });
  assert.deepEqual(pjVitalityCondition({ pv: 3, pvMax: 16, cor: 2 }), { key: "injured", dnModifier: 1, incapacitated: false, dead: false });
  assert.deepEqual(pjVitalityCondition({ pv: 0, pvMax: 16, cor: 2 }), { key: "stunned", dnModifier: 2, incapacitated: false, dead: false });
  assert.deepEqual(pjVitalityCondition({ pv: -2, pvMax: 16, cor: 2 }), { key: "unconscious", dnModifier: 0, incapacitated: true, dead: false });
  assert.deepEqual(pjVitalityCondition({ pv: -5, pvMax: 16, cor: 2 }), { key: "severe", dnModifier: 0, incapacitated: true, dead: false });
  assert.deepEqual(pjVitalityCondition({ pv: -8, pvMax: 16, cor: 2 }), { key: "critical", dnModifier: 0, incapacitated: true, dead: false });
  assert.deepEqual(pjVitalityCondition({ pv: -10, pvMax: 16, cor: 2 }), { key: "dead", dnModifier: 0, incapacitated: true, dead: true });
});

test("effectiveDifficulty combines vitality DN penalty and tool/shield/preparation reducers with floor 1", () => {
  // Manual example: lockpick DN 3 + tool -2
  assert.equal(effectiveDifficulty({ baseDifficulty: 3, vitalityDnModifier: 0, toolReducer: 2 }), 1);
  assert.equal(effectiveDifficulty({ baseDifficulty: 3, vitalityDnModifier: 1, toolReducer: 2 }), 2);
  assert.equal(effectiveDifficulty({ baseDifficulty: 3, vitalityDnModifier: 2, toolReducer: 2 }), 3);
  // Shield example: DN 3 + Atordoado (+2) - Shield (-2) = 3
  assert.equal(effectiveDifficulty({ baseDifficulty: 3, vitalityDnModifier: 2, shieldReducer: 2 }), 3);
  // Floor at 1
  assert.equal(effectiveDifficulty({ baseDifficulty: 2, preparationReducer: 3 }), 1);
});

test("treatmentRequirements matches official condition recovery rules", () => {
  assert.equal(treatmentRequirements("unconscious").minDifficulty, 2);
  assert.equal(treatmentRequirements("unconscious").requiresKnowledge, false);
  assert.equal(treatmentRequirements("severe").minDifficulty, 3);
  assert.equal(treatmentRequirements("severe").requiresKnowledge, true);
  assert.equal(treatmentRequirements("critical").requiresCenter, true);
  assert.equal(treatmentRequirements("dead").possible, false);
});
