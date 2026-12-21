// Resource HUD bars and system-category grouping helpers (pure rules).
import test from "node:test";
import assert from "node:assert/strict";

import { BRUMAS } from "../module/config.mjs";
import { resourceBar } from "../module/rules/hud.mjs";
import {
  ATTRIBUTE_ORDER,
  EQUIPMENT_CATEGORY_ORDER,
  POWER_KIND_ORDER,
  groupByOrder,
  groupSkillsByTags
} from "../module/rules/groups.mjs";

test("resourceBar clamps fill percent and classifies states (PV can be negative)", () => {
  assert.deepEqual(resourceBar(10, 10), { percent: 100, state: "full" });
  assert.deepEqual(resourceBar(0, 10), { percent: 0, state: "empty" });
  assert.deepEqual(resourceBar(-4, 10), { percent: 0, state: "empty" });
  assert.deepEqual(resourceBar(2, 10), { percent: 20, state: "low" });
  assert.deepEqual(resourceBar(5, 10), { percent: 50, state: "mid" });
  assert.deepEqual(resourceBar(13, 16), { percent: 81.3, state: "high" });
  assert.equal(resourceBar(5, 0).percent, 100);
});

test("category order constants mirror CONFIG.BRUMAS", () => {
  assert.deepEqual([...ATTRIBUTE_ORDER], Object.keys(BRUMAS.attributes));
  assert.deepEqual([...POWER_KIND_ORDER], Object.keys(BRUMAS.powerKinds));
  assert.deepEqual([...EQUIPMENT_CATEGORY_ORDER].sort(), Object.keys(BRUMAS.equipmentCategories).sort());
});

test("groupByOrder keeps system category order and puts unknown keys last", () => {
  const groups = groupByOrder(
    [{ k: "esp", n: "b" }, { k: "cor", n: "a" }, { k: "md", n: "c" }, { k: "zzz", n: "d" }, { k: "cor", n: "e" }],
    (item) => item.k,
    ATTRIBUTE_ORDER
  );
  assert.deepEqual(groups.map((group) => group.key), ["cor", "md", "esp", "zzz"]);
  assert.deepEqual(groups[0].items.map((item) => item.n), ["a", "e"]);
  assert.equal(groups.reduce((sum, group) => sum + group.items.length, 0), 5);
});

test("Talent skills are grouped by linked attribute tags (COR / MD / ESP) without losing any skill", () => {
  const seen = new Set();
  for (const talent of Object.keys(BRUMAS.talents)) {
    const groups = groupSkillsByTags(BRUMAS.skills, talent);
    const expectedCount = Object.values(BRUMAS.skills).filter((skill) => skill.talent === talent).length;
    const total = groups.reduce((sum, group) => sum + group.skills.length, 0);
    assert.equal(total, expectedCount, talent);
    assert.ok(groups.length >= 1, talent);
    for (const group of groups) {
      assert.equal(group.key, group.tags.join("+"));
      for (const skill of group.skills) {
        assert.equal(skill.talent, talent);
        assert.ok(!seen.has(skill.key), `duplicate ${skill.key}`);
        seen.add(skill.key);
        assert.deepEqual(skill.tags, group.tags);
      }
    }
  }
  assert.equal(seen.size, Object.keys(BRUMAS.skills).length);
  const combatTags = groupSkillsByTags(BRUMAS.skills, "combat").map((group) => group.tags.join("+"));
  assert.ok(combatTags.includes("cor+md") && combatTags.includes("cor") && combatTags.includes("md"));
  const survivalTags = groupSkillsByTags(BRUMAS.skills, "survival").map((group) => group.tags.join("+"));
  assert.ok(survivalTags.includes("md+esp") && survivalTags.includes("esp+md"));
});
