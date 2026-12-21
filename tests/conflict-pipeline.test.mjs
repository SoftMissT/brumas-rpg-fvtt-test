// Conflict Test pipeline ("Rolando Dados"): Final Difficulty, Advantages/Disadvantages and the roll dialog form.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { effectiveDifficulty } from "../module/rules/vitality.mjs";
import { conflictDifficulty, planConflict } from "../module/rules/conflict.mjs";
import { previewFromForm, readConflictForm } from "../module/rolls/conflict-dialog.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

test("effectiveDifficulty: Initial + Disadvantages + Vitality - Reduction, never below 1 (old callers unchanged)", () => {
  assert.equal(effectiveDifficulty({ baseDifficulty: 2 }), 2);
  assert.equal(effectiveDifficulty({ baseDifficulty: 2, disadvantageDn: 1 }), 3);
  assert.equal(effectiveDifficulty({ baseDifficulty: 2, disadvantageDn: 1, vitalityDnModifier: 2 }), 5);
  assert.equal(effectiveDifficulty({ baseDifficulty: 4, reduction: 2 }), 2);
  assert.equal(effectiveDifficulty({ baseDifficulty: 2, disadvantageDn: 1, vitalityDnModifier: 1, reduction: 3 }), 1);
  assert.equal(effectiveDifficulty({ baseDifficulty: 1, reduction: 3 }), 1, "floor 1");
  // Disadvantage DN is a sum over several Disadvantages: no cap of 3.
  assert.equal(effectiveDifficulty({ baseDifficulty: 1, disadvantageDn: 5 }), 6);
  // Legacy reducers still combine with the new parameters.
  assert.equal(effectiveDifficulty({ baseDifficulty: 5, reduction: 1, toolReducer: 2 }), 2);
  assert.throws(() => effectiveDifficulty({ baseDifficulty: 3, reduction: 4 }), RangeError);
  assert.throws(() => effectiveDifficulty({ baseDifficulty: 3, disadvantageDn: -1 }), RangeError);
  assert.throws(() => effectiveDifficulty({ baseDifficulty: 3, vitalityDnModifier: 3 }), RangeError, "Ferido/Atordoado are not cumulative");
});

test("conflictDifficulty returns the parts and the tier used by the preview and the chat card", () => {
  assert.deepEqual(conflictDifficulty({ baseDifficulty: 2, vitalityDnModifier: 1, disadvantageDn: 1, reduction: 0 }), {
    base: 2,
    disadvantage: 1,
    vitality: 1,
    reduction: 0,
    finalDifficulty: 4,
    tier: "elevated"
  });
  assert.equal(conflictDifficulty({ baseDifficulty: 12, vitalityDnModifier: 2 }).tier, null, "no tier above 12");
});

test("planConflict: Disadvantages and Vitality raise the DN but never remove dice", () => {
  const base = { talentLevel: 3, knowledgeLevels: [2], advantageDice: [3], baseDifficulty: 2 };
  const clean = planConflict(base);
  const hurt = planConflict({ ...base, disadvantageDn: 2, vitalityDnModifier: 2 });
  assert.equal(clean.pool.total, 8);
  assert.deepEqual(hurt.pool, clean.pool);
  assert.equal(clean.finalDifficulty, 2);
  assert.equal(hurt.finalDifficulty, 6);
  assert.equal(hurt.tier, "elevated");
  // Each Advantage adds 1..3 dice; a Knowledge adds 1 die per level.
  assert.equal(planConflict({ ...base, advantageDice: [1, 3, 2] }).pool.total, 3 + 2 + 6);
  assert.throws(() => planConflict({ ...base, advantageDice: [4] }), RangeError);
});

/** Minimal stand-in for the dialog <form>: only the DOM calls readConflictForm makes. */
function fakeForm({ values = {}, checked = {}, disadvantages = [] } = {}) {
  return {
    elements: {
      namedItem: (name) => (name in values ? (typeof values[name] === "object" ? values[name] : { value: values[name] }) : null)
    },
    querySelectorAll: (selector) => {
      const match = selector.match(/^input\[name="(\w+)"\]:checked$/);
      if (match) return checked[match[1]] ?? [];
      if (selector === "input[data-disadvantage-id]") return disadvantages;
      throw new Error(`unexpected selector ${selector}`);
    }
  };
}
const box = (value, name) => ({ value, checked: true, dataset: { name } });
const dn = (id, name, value) => ({ value: String(value), dataset: { disadvantageId: id, name } });

test("readConflictForm: several Advantages by name (1-3 dice each), Disadvantage DN, reduction and clamping", () => {
  const form = fakeForm({
    values: {
      skill: "fight:md",
      difficulty: "2",
      "advantageDice-adv1": "3",
      "advantageDice-adv2": "9",
      "advantageDice-adv3": "0",
      difficultyReduction: "1",
      narratorDice: "2",
      bonusPoint: { checked: true }
    },
    checked: {
      knowledge: [box("k1", "Esgrima"), box("k2", "Anatomia")],
      advantage: [box("adv1", "Reflexos Rápidos"), box("adv2", "Ambidestria"), box("adv3", "Sorte")]
    },
    disadvantages: [dn("dis1", "Medo de Altura", 1), dn("dis2", "Arrogância", 0), dn("dis3", "Manco", 7)]
  });
  assert.deepEqual(readConflictForm(form), {
    skill: "fight",
    attribute: "md",
    difficulty: 2,
    knowledgeIds: ["k1", "k2"],
    knowledgeNames: ["Esgrima", "Anatomia"],
    advantageIds: ["adv1", "adv2", "adv3"],
    advantageNames: ["Reflexos Rápidos", "Ambidestria", "Sorte"],
    advantageDice: [3, 3, 1],
    disadvantageIds: ["dis1", "dis3"],
    disadvantageNames: ["Medo de Altura", "Manco"],
    disadvantageDn: 4,
    difficultyReduction: 1,
    narratorDice: 2,
    bonusPoints: 1
  });
});

test("readConflictForm: empty dialog defaults to a valid Basic test with no extra dice", () => {
  const options = readConflictForm(fakeForm({ values: { skill: "dodge:md", difficulty: "", difficultyReduction: "7" } }));
  assert.equal(options.difficulty, 1, "an empty difficulty is clamped to 1");
  assert.equal(options.difficultyReduction, 3, "reduction is clamped to 3");
  assert.deepEqual(options.advantageDice, []);
  assert.equal(options.disadvantageDn, 0);
  assert.equal(options.narratorDice, 0);
  assert.equal(options.bonusPoints, 0);
});

test("previewFromForm uses the same rule as the roll and tolerates invalid input", () => {
  const preview = previewFromForm({ difficulty: 2, disadvantageDn: 1, difficultyReduction: 0 }, 1);
  assert.equal(preview.finalDifficulty, 4);
  assert.equal(preview.tier, "elevated");
  assert.equal(previewFromForm({ difficulty: 0, disadvantageDn: 0, difficultyReduction: 0 }, 0), null);
});

test("roll dialog template: Vitality header, Advantages/Disadvantages by name, reduction and live DN preview", () => {
  const source = readFileSync(join(ROOT, "templates", "dialog", "roll-conflict.hbs"), "utf8");
  assert.match(source, /class="brumas-roll-vitality/);
  assert.match(source, /name="advantage" value="\{\{id\}\}" data-name="\{\{name\}\}"/);
  assert.match(source, /name="advantageDice-\{\{id\}\}" value="1" min="1" max="3"/);
  assert.match(source, /data-disadvantage-id="\{\{id\}\}"/);
  assert.match(source, /name="disadvantageDn-\{\{id\}\}" value="0" min="0" max="3"/);
  assert.match(source, /name="difficultyReduction"/);
  assert.match(source, /data-brumas-dn-preview/);
  assert.match(source, /BRUMAS\.Roll\.noAdvantages/);
  assert.match(source, /name="knowledge" value="\{\{id\}\}"/);
  assert.doesNotMatch(source, /name="advantageDice"[ >]/, "the old generic Advantage dice field is gone");

  const dialog = readFileSync(join(ROOT, "module", "rolls", "conflict-dialog.mjs"), "utf8");
  assert.match(dialog, /condition\.incapacitated[\s\S]*?BRUMAS\.Error\.incapacitatedCannotRoll[\s\S]*?return null;/);
  assert.match(dialog, /render: \(event, dialog\) =>/);
});
