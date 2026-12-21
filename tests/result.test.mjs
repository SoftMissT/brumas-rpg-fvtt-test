// Classification of a Conflict Test. No Foundry stub: module/rules is pure.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  RESULT_TYPES, classifyResult, countSuccesses, difficultyTier, facesFromDiceTerms
} from "../module/rules/index.mjs";

const { CRITICAL_FAILURE, EXTRAORDINARY, SUCCESS, PARTIAL, FAILURE } = RESULT_TYPES;

test("p.4: a die counts as 1 success on 8 or more; 2-7 and 1 contribute nothing", () => {
  assert.equal(countSuccesses([1, 2, 7]), 0);
  assert.equal(countSuccesses([8, 11, 12]), 3);
  assert.equal(countSuccesses([7, 8]), 1);
});

test("p.10: successes equal to the difficulty is a Success; one less is a Partial Success", () => {
  assert.equal(classifyResult({ dice: [8, 9, 3], difficulty: 2 }).type, SUCCESS);
  assert.equal(classifyResult({ dice: [8, 9, 3], difficulty: 3 }).type, PARTIAL);
  assert.equal(classifyResult({ dice: [8, 9, 10], difficulty: 1 }).type, SUCCESS);
});

test("p.6: difficulty tier boundaries (Basic 1-3, Elevated 4-6, Epic 7-9, Divine 10-12)", () => {
  assert.equal(difficultyTier(1), "basic");
  assert.equal(difficultyTier(3), "basic");
  assert.equal(difficultyTier(4), "elevated");
  assert.equal(difficultyTier(6), "elevated");
  assert.equal(difficultyTier(7), "epic");
  assert.equal(difficultyTier(9), "epic");
  assert.equal(difficultyTier(10), "divine");
  assert.equal(difficultyTier(12), "divine");
  assert.equal(difficultyTier(13), null, "no tier defined above 12 (digest §11)");
});

test("p.7: difficulty never below 1 success", () => {
  assert.throws(() => classifyResult({ dice: [9], difficulty: 0 }), RangeError);
  assert.throws(() => difficultyTier(0), RangeError);
  assert.throws(() => classifyResult({ dice: [9], difficulty: 1.5 }), TypeError);
});

test("p.10: all dice on 1 is a Critical Failure (including a single die)", () => {
  assert.equal(classifyResult({ dice: [1, 1, 1, 1], difficulty: 1 }).type, CRITICAL_FAILURE);
  assert.equal(classifyResult({ dice: [1], difficulty: 1 }).type, CRITICAL_FAILURE);
});

test("p.10: some dice on 1 but not all is an ordinary Failure", () => {
  const result = classifyResult({ dice: [1, 1, 5], difficulty: 1 });
  assert.equal(result.type, FAILURE);
  assert.equal(result.ones, 2);
});

test("p.10: all dice on 12 is an Extraordinary Success (including a single die)", () => {
  assert.equal(classifyResult({ dice: [12, 12, 12], difficulty: 3 }).type, EXTRAORDINARY);
  assert.equal(classifyResult({ dice: [12], difficulty: 1 }).type, EXTRAORDINARY);
});

test("p.10 + digest §11.6: all 12s stays Extraordinary even below the difficulty", () => {
  const result = classifyResult({ dice: [12, 12], difficulty: 5 });
  assert.equal(result.type, EXTRAORDINARY);
  assert.equal(result.successes, 2);
});

test("p.10: at least 1 success but below the difficulty is a Partial Success", () => {
  const result = classifyResult({ dice: [8, 3, 2], difficulty: 2 });
  assert.equal(result.type, PARTIAL);
  assert.equal(result.successes, 1);
});

test("p.10: no die at 8 or more is a Failure", () => {
  assert.equal(classifyResult({ dice: [2, 7, 5], difficulty: 1 }).type, FAILURE);
});

test("p.10: mixing 1s and 12s is neither Critical nor Extraordinary", () => {
  const result = classifyResult({ dice: [1, 12], difficulty: 1 });
  assert.equal(result.type, SUCCESS);
  assert.deepEqual({ ones: result.ones, twelves: result.twelves }, { ones: 1, twelves: 1 });
});

test("p.4: an empty pool is rejected (it would otherwise read as 'all dice on 1')", () => {
  assert.throws(() => classifyResult({ dice: [], difficulty: 1 }), RangeError);
});

test("p.4: faces outside 1..12 are rejected", () => {
  assert.throws(() => classifyResult({ dice: [0], difficulty: 1 }), RangeError);
  assert.throws(() => classifyResult({ dice: [13], difficulty: 1 }), RangeError);
});

test("p.21: faces are read from every counted die result of every source term", () => {
  const terms = [
    { results: [{ result: 12, active: true }, { result: 3, active: true }] },
    { results: [{ result: 1, active: true }, { result: 9, active: false }, { result: 8, discarded: true }] }
  ];
  assert.deepEqual(facesFromDiceTerms(terms), [12, 3, 1]);
});
