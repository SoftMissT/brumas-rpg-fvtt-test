import test from "node:test";
import assert from "node:assert/strict";

import {
  PC_XP_COST,
  XP_AWARDS,
  canBuyPc,
  canUpgradeTalent,
  talentUpgradeCost
} from "../module/rules/xp.mjs";

test("brpg.pdf p.20: XP award table and Talent/PC costs match official values", () => {
  assert.equal(XP_AWARDS.participated, 20);
  assert.equal(XP_AWARDS.stayedFocused, 40);
  assert.equal(XP_AWARDS.helpedSafely, 50);
  assert.equal(XP_AWARDS.riskedToSave, 60);
  assert.equal(XP_AWARDS.epicAction, 60);
  assert.equal(XP_AWARDS.bestRoleplay, 40);

  assert.equal(talentUpgradeCost(1), 150);
  assert.equal(talentUpgradeCost(2), 225);
  assert.equal(talentUpgradeCost(3), 300);
  assert.equal(talentUpgradeCost(4), 450);
  assert.equal(talentUpgradeCost(5), null);
  assert.equal(PC_XP_COST, 300);
});

test("brpg.pdf p.20: Lia example (170 XP -> Talent 1->2 leaves 20 XP; 340 XP -> 1 PC leaves 40 XP)", () => {
  assert.deepEqual(canUpgradeTalent({ currentLevel: 1, xp: 170 }), { allowed: true, cost: 150, remainingXp: 20 });
  assert.deepEqual(canUpgradeTalent({ currentLevel: 5, xp: 500 }), { allowed: false, cost: null, remainingXp: 500 });
  assert.deepEqual(canBuyPc({ xp: 340 }), { allowed: true, cost: 300, remainingXp: 40 });
  assert.deepEqual(canBuyPc({ xp: 299 }), { allowed: false, cost: 300, remainingXp: 299 });
});
