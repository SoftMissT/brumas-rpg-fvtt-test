// Portrait URL candidates (Imgur support) and expanded Item detail contexts.
import test from "node:test";
import assert from "node:assert/strict";

import { BRUMAS } from "../module/config.mjs";
import { candidateImageUrls } from "../module/sheets/portrait-url.mjs";
import { buildItemDetailContext } from "../module/sheets/item-detail.mjs";
import {
  buildArmorItem,
  buildKnowledgeItem,
  buildPeculiarityItem,
  buildPowerItem,
  buildTalentItem,
  buildWeaponItem
} from "../module/catalog/build.mjs";
import { TALENT_CATALOG } from "../module/catalog/talents.mjs";
import { KNOWLEDGE_CATALOG } from "../module/catalog/knowledge.mjs";
import { ADVANTAGES_CATALOG } from "../module/catalog/advantages.mjs";
import { WEAPONS_CATALOG, ARMORS_CATALOG, POWERS_CATALOG } from "../module/catalog/equipment.mjs";

const i18n = {
  localize: (key) => key,
  format: (key, data) => `${key} ${JSON.stringify(data)}`
};

test("portrait URL candidates: direct imgur, imgur page links, generic https and relative paths", () => {
  assert.deepEqual(candidateImageUrls("https://i.imgur.com/AbC123.png"), ["https://i.imgur.com/AbC123.png"]);
  assert.deepEqual(candidateImageUrls("https://i.imgur.com/AbC123"), [
    "https://i.imgur.com/AbC123.png",
    "https://i.imgur.com/AbC123.jpg",
    "https://i.imgur.com/AbC123.jpeg",
    "https://i.imgur.com/AbC123.webp"
  ]);
  assert.deepEqual(candidateImageUrls("https://imgur.com/AbC123"), [
    "https://i.imgur.com/AbC123.png",
    "https://i.imgur.com/AbC123.jpg",
    "https://i.imgur.com/AbC123.jpeg",
    "https://i.imgur.com/AbC123.webp"
  ]);
  assert.deepEqual(candidateImageUrls("https://imgur.com/a/album1"), []);
  assert.deepEqual(candidateImageUrls("https://imgur.com/gallery/album1"), []);
  assert.deepEqual(candidateImageUrls("/systems/brumas-rpg/assets/icons/knowledge.svg"), [
    "/systems/brumas-rpg/assets/icons/knowledge.svg"
  ]);
  assert.deepEqual(candidateImageUrls("javascript:alert(1)"), []);
  assert.deepEqual(candidateImageUrls("   "), []);
  assert.equal(candidateImageUrls("https://example.com/portrait.jpg")[0], "https://example.com/portrait.jpg");
});

test("item detail context explains each Item type with facts, description and rule hint", () => {
  const cases = [
    [buildTalentItem(TALENT_CATALOG[0], { level: 2 }), "talent", "BRUMAS.Detail.hint.talent"],
    [buildKnowledgeItem(KNOWLEDGE_CATALOG[0], { level: 3 }), "knowledge", "BRUMAS.Detail.hint.knowledge"],
    [buildPeculiarityItem(ADVANTAGES_CATALOG[0]), "peculiarity", "BRUMAS.Detail.hint.peculiarity"],
    [buildWeaponItem(WEAPONS_CATALOG[0]), "equipment", "BRUMAS.Detail.hint.equipment"],
    [buildArmorItem(ARMORS_CATALOG[0]), "equipment", "BRUMAS.Detail.hint.equipment"],
    [buildPowerItem(POWERS_CATALOG[0]), "power", "BRUMAS.Detail.hint.power"]
  ];
  for (const [data, type, hint] of cases) {
    const item = { id: "item1", ...data };
    const context = buildItemDetailContext(item, BRUMAS, i18n);
    assert.equal(context.name, data.name);
    assert.equal(context.typeLabel, `TYPES.Item.${type}`);
    assert.equal(context.hint, hint);
    assert.ok(context.facts.length >= 2, `${data.name}: facts`);
    for (const fact of context.facts) {
      assert.equal(typeof fact.label, "string");
      assert.equal(typeof fact.value, "string");
      assert.ok(fact.label.length > 0 && fact.value.length > 0);
    }
    assert.equal(context.hasDescription, true);
    assert.ok(context.description.length > 10);
  }

  const knowledge = buildItemDetailContext({ id: "k", ...buildKnowledgeItem(KNOWLEDGE_CATALOG[0], { level: 3 }) }, BRUMAS, i18n);
  const knowledgeLabels = knowledge.facts.map((fact) => fact.label);
  for (const key of ["BRUMAS.Detail.level", "BRUMAS.Detail.attribute", "BRUMAS.Detail.dice", "BRUMAS.Detail.ntnfns", "BRUMAS.Detail.highFantasy"]) {
    assert.ok(knowledgeLabels.includes(key), key);
  }

  const weapon = buildItemDetailContext({ id: "w", ...buildWeaponItem(WEAPONS_CATALOG[0]) }, BRUMAS, i18n);
  const weaponLabels = weapon.facts.map((fact) => fact.label);
  for (const key of ["BRUMAS.Detail.damageDice", "BRUMAS.Detail.fullDamage", "BRUMAS.Detail.partialDamage", "BRUMAS.Detail.parryDifficulty"]) {
    assert.ok(weaponLabels.includes(key), key);
  }

  const armor = buildItemDetailContext({ id: "a", ...buildArmorItem(ARMORS_CATALOG[0]) }, BRUMAS, i18n);
  const armorFacts = Object.fromEntries(armor.facts.map((fact) => [fact.label, fact.value]));
  assert.equal(armorFacts["BRUMAS.Detail.absorption"], String(ARMORS_CATALOG[0].absorption));
  assert.equal(armorFacts["BRUMAS.Detail.durability"], `${ARMORS_CATALOG[0].durability} / ${ARMORS_CATALOG[0].durability}`);

  const talent = buildItemDetailContext({ id: "t", ...buildTalentItem(TALENT_CATALOG[0], { level: 2 }) }, BRUMAS, i18n);
  assert.ok(talent.skillGroups.length >= 1);
  assert.ok(talent.skillGroups.every((group) => group.skills.length > 0 && group.label.length > 0));
});
