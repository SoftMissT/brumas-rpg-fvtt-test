// Derived character values. No Foundry stub: module/rules is pure.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  attributeCreationWarnings, deriveResources, knowledgeDice, pbMax, pcBase, pvMax
} from "../module/rules/index.mjs";

test("p.15: PV = 10 + COR x 3 (PDF example: COR 2 gives 16)", () => {
  assert.equal(pvMax(2), 16);
  assert.equal(pvMax(0), 10);
  assert.equal(pvMax(3), 19);
});

test("p.15: PB = 3 + ESP (PDF example: ESP 1 gives 4)", () => {
  assert.equal(pbMax(1), 4);
  assert.equal(pbMax(0), 3);
});

test("p.15: initial PC = 2, or 3 with MD 3 (PDF table MD 0..3)", () => {
  assert.equal(pcBase(0), 2);
  assert.equal(pcBase(1), 2);
  assert.equal(pcBase(2), 2);
  assert.equal(pcBase(3), 3);
});

test("p.15: derived resources for the 'physical character' example (COR 3, MD 1, ESP 1)", () => {
  assert.deepEqual(deriveResources({ cor: 3, md: 1, esp: 1 }), { pvMax: 19, pbMax: 4, pcBase: 2 });
});

test("p.15: negative or non-integer attributes are rejected", () => {
  assert.throws(() => pvMax(-1), RangeError);
  assert.throws(() => pbMax(1.5), TypeError);
});

test("p.18: a Knowledge adds 1 die per level, levels 1..5", () => {
  assert.equal(knowledgeDice(1), 1);
  assert.equal(knowledgeDice(5), 5);
  assert.throws(() => knowledgeDice(6), RangeError);
  assert.throws(() => knowledgeDice(0), RangeError);
});

test("p.15: creation limits are soft warnings, not errors", () => {
  assert.deepEqual(attributeCreationWarnings({ cor: 2, md: 2, esp: 1 }), []);
  assert.deepEqual(attributeCreationWarnings({ cor: 3, md: 1, esp: 1 }), []);
  assert.deepEqual(attributeCreationWarnings({ cor: 4, md: 1, esp: 0 }), [
    { code: "aboveCreationMax", attribute: "cor", value: 4 }
  ]);
  assert.deepEqual(attributeCreationWarnings({ cor: 0, md: 0, esp: 0 }), [{ code: "creationTotal", total: 0 }]);
});
