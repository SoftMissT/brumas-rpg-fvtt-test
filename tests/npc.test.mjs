import test from "node:test";
import assert from "node:assert/strict";

import {
  NPC_LIFE_MODIFIER_MAX,
  NPC_LIFE_MODIFIER_MIN,
  NPC_MAX_ATTACKS,
  applyAbsorption,
  deriveNpcVitality,
  effectiveNpcStat,
  npcAttackRawDamage,
  npcVitalityCondition
} from "../module/rules/npc.mjs";

test("Criando NPCs §3: Aldren (COR 2, mod 1) has 16 PV max; mod 3 gives 48 PV max", () => {
  assert.deepEqual(deriveNpcVitality({ cor: 2, lifeModifier: 1 }), { pvBase: 16, pvMax: 16 });
  assert.deepEqual(deriveNpcVitality({ cor: 2, lifeModifier: 3 }), { pvBase: 16, pvMax: 48 });
  assert.deepEqual(deriveNpcVitality({ cor: 0, lifeModifier: 0.5 }), { pvBase: 10, pvMax: 5 });
  assert.deepEqual(deriveNpcVitality({ cor: 3, lifeModifier: 8 }), { pvBase: 19, pvMax: 152 });
});

test("Criando NPCs §3: lifeModifier outside 0.5..8 is rejected", () => {
  assert.throws(() => deriveNpcVitality({ cor: 2, lifeModifier: NPC_LIFE_MODIFIER_MIN - 0.1 }), RangeError);
  assert.throws(() => deriveNpcVitality({ cor: 2, lifeModifier: NPC_LIFE_MODIFIER_MAX + 0.1 }), RangeError);
});

test("Criando NPCs §6 & §15: exact Vitality conditions for COR 0..3 (mod 1) and negative PV", () => {
  // Aldren: COR 2, pvMax 16
  assert.equal(npcVitalityCondition({ pv: 16, pvMax: 16, cor: 2, lifeModifier: 1 }).key, "healthy");
  assert.equal(npcVitalityCondition({ pv: 11, pvMax: 16, cor: 2, lifeModifier: 1 }).key, "healthy");
  assert.equal(npcVitalityCondition({ pv: 10, pvMax: 16, cor: 2, lifeModifier: 1 }).key, "bruised");
  assert.equal(npcVitalityCondition({ pv: 5, pvMax: 16, cor: 2, lifeModifier: 1 }).key, "bruised");
  assert.equal(npcVitalityCondition({ pv: 4, pvMax: 16, cor: 2, lifeModifier: 1 }).key, "injured");
  assert.equal(npcVitalityCondition({ pv: 1, pvMax: 16, cor: 2, lifeModifier: 1 }).key, "injured");
  assert.equal(npcVitalityCondition({ pv: 0, pvMax: 16, cor: 2, lifeModifier: 1 }).key, "stunned");
  assert.equal(npcVitalityCondition({ pv: -1, pvMax: 16, cor: 2, lifeModifier: 1 }).key, "unconscious");
  assert.equal(npcVitalityCondition({ pv: -3, pvMax: 16, cor: 2, lifeModifier: 1 }).key, "unconscious");
  assert.equal(npcVitalityCondition({ pv: -4, pvMax: 16, cor: 2, lifeModifier: 1 }).key, "severe");
  assert.equal(npcVitalityCondition({ pv: -6, pvMax: 16, cor: 2, lifeModifier: 1 }).key, "severe");
  assert.equal(npcVitalityCondition({ pv: -7, pvMax: 16, cor: 2, lifeModifier: 1 }).key, "critical");
  assert.equal(npcVitalityCondition({ pv: -9, pvMax: 16, cor: 2, lifeModifier: 1 }).key, "critical");
  assert.equal(npcVitalityCondition({ pv: -10, pvMax: 16, cor: 2, lifeModifier: 1 }).key, "dead");
  assert.equal(npcVitalityCondition({ pv: -25, pvMax: 16, cor: 2, lifeModifier: 1 }).key, "dead");

  // COR 0 boundary: 8 healthy, 7 bruised
  assert.equal(npcVitalityCondition({ pv: 8, pvMax: 10, cor: 0, lifeModifier: 1 }).key, "healthy");
  assert.equal(npcVitalityCondition({ pv: 7, pvMax: 10, cor: 0, lifeModifier: 1 }).key, "bruised");
  // COR 3 boundary: 12 healthy, 11 bruised
  assert.equal(npcVitalityCondition({ pv: 12, pvMax: 19, cor: 3, lifeModifier: 1 }).key, "healthy");
  assert.equal(npcVitalityCondition({ pv: 11, pvMax: 19, cor: 3, lifeModifier: 1 }).key, "bruised");
});

test("Criando NPCs §7: Effective Pressure & Resistance drop by condition penalty, floor at 1, Pressure null when incapacitated", () => {
  const healthy = npcVitalityCondition({ pv: 16, pvMax: 16, cor: 2, lifeModifier: 1 });
  const injured = npcVitalityCondition({ pv: 3, pvMax: 16, cor: 2, lifeModifier: 1 });
  const stunned = npcVitalityCondition({ pv: 0, pvMax: 16, cor: 2, lifeModifier: 1 });
  const unconscious = npcVitalityCondition({ pv: -2, pvMax: 16, cor: 2, lifeModifier: 1 });

  // Aldren Combat Pressure 2, Resistance 3
  assert.equal(effectiveNpcStat({ base: 2, condition: healthy, kind: "pressure" }), 2);
  assert.equal(effectiveNpcStat({ base: 2, condition: injured, kind: "pressure" }), 1);
  assert.equal(effectiveNpcStat({ base: 2, condition: stunned, kind: "pressure" }), 1); // floor at 1
  assert.equal(effectiveNpcStat({ base: 2, condition: unconscious, kind: "pressure" }), null);

  assert.equal(effectiveNpcStat({ base: 3, condition: healthy, kind: "resistance" }), 3);
  assert.equal(effectiveNpcStat({ base: 3, condition: injured, kind: "resistance" }), 2);
  assert.equal(effectiveNpcStat({ base: 3, condition: stunned, kind: "resistance" }), 1);
  assert.equal(effectiveNpcStat({ base: null, condition: healthy, kind: "pressure" }), null);
});

test("Criando NPCs §9: NPC attack raw damage formulas (Aldren & injured creature examples)", () => {
  assert.equal(NPC_MAX_ATTACKS, 5);
  // Aldren Estocada de Lança: full 4, partial 2, effectivePressure 2
  assert.equal(npcAttackRawDamage({ reactionOutcome: "success", fullDamage: 4, partialDamage: 2, effectivePressure: 2 }), 0);
  assert.equal(npcAttackRawDamage({ reactionOutcome: "partial", fullDamage: 4, partialDamage: 2, effectivePressure: 2 }), 2);
  assert.equal(npcAttackRawDamage({ reactionOutcome: "failure", fullDamage: 4, partialDamage: 2, effectivePressure: 2 }), 6);

  // Injured creature: full 5, partial 2, effectivePressure 3 -> failure 8
  assert.equal(npcAttackRawDamage({ reactionOutcome: "failure", fullDamage: 5, partialDamage: 2, effectivePressure: 3 }), 8);
});

test("Criando NPCs §11: Absorption reduces raw damage and never goes below 0", () => {
  assert.equal(applyAbsorption({ rawDamage: 6, absorption: 2 }), 4);
  assert.equal(applyAbsorption({ rawDamage: 2, absorption: 3 }), 0);
  assert.equal(applyAbsorption({ rawDamage: 0, absorption: 5 }), 0);
});
