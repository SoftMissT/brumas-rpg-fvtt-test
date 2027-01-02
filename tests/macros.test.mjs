// Creation macros: shared Item builders, the macros compendium, and the DialogV2 flows (mocked Foundry).
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { BRUMAS } from "../module/config.mjs";
import * as macros from "../module/macros.mjs";
import {
  buildArmorItem,
  buildKnowledgeItem,
  buildPeculiarityItem,
  buildPowerItem,
  buildShieldItem,
  buildTalentItem,
  buildWeaponItem,
  escapeHtml,
  textToHtml
} from "../module/catalog/build.mjs";
import { TALENT_CATALOG } from "../module/catalog/talents.mjs";
import { KNOWLEDGE_CATALOG } from "../module/catalog/knowledge.mjs";
import { ADVANTAGES_CATALOG } from "../module/catalog/advantages.mjs";
import { DISADVANTAGES_CATALOG } from "../module/catalog/disadvantages.mjs";
import {
  ARMORS_CATALOG,
  POWERS_CATALOG,
  SHIELDS_CATALOG,
  WEAPONS_CATALOG
} from "../module/catalog/equipment.mjs";
import { MACRO_PACK } from "../tools/build-catalog.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const ICON_ROOT = "systems/brumas-rpg/assets/icons/";
const iconExists = (img) => existsSync(join(ROOT, img.replace(/^systems\/brumas-rpg\//, "")));

/* -------------------------------------------- */
/*  Item builders (pure)                        */
/* -------------------------------------------- */

test("build helpers escape HTML and turn paragraphs/bullets into safe description HTML", () => {
  assert.equal(escapeHtml(`<a href="x">&'`), "&lt;a href=&quot;x&quot;&gt;&amp;'");
  assert.equal(textToHtml("Linha 1\nLinha 2\n\n- A\n- B"), "<p>Linha 1 Linha 2</p>\n<ul><li>A</li><li>B</li></ul>");
  assert.equal(textToHtml("<script>alert(1)</script>"), "<p>&lt;script&gt;alert(1)&lt;/script&gt;</p>");
  assert.equal(textToHtml("  \n "), "");
});

test("catalog builders produce the same Item shapes used by the compendiums (valid icons)", () => {
  const talent = buildTalentItem(TALENT_CATALOG[0], { level: 3 });
  assert.deepEqual(
    { type: talent.type, name: talent.name, img: talent.img, key: talent.system.key, level: talent.system.level },
    { type: "talent", name: TALENT_CATALOG[0].name, img: `${ICON_ROOT}icon_talent_${TALENT_CATALOG[0].key}.webp`, key: TALENT_CATALOG[0].key, level: 3 }
  );
  assert.ok(talent.system.description.startsWith("<p>"));

  const knowledge = buildKnowledgeItem(KNOWLEDGE_CATALOG[0], { level: 2 });
  assert.equal(knowledge.type, "knowledge");
  assert.equal(knowledge.system.level, 2);
  assert.equal(knowledge.system.attribute, KNOWLEDGE_CATALOG[0].attribute);
  assert.equal(knowledge.system.nt, KNOWLEDGE_CATALOG[0].nt);

  const advantage = buildPeculiarityItem(ADVANTAGES_CATALOG[0]);
  const disadvantage = buildPeculiarityItem(DISADVANTAGES_CATALOG[0]);
  assert.deepEqual([advantage.type, advantage.system.kind, disadvantage.system.kind], ["peculiarity", "advantage", "disadvantage"]);

  const weapon = buildWeaponItem(WEAPONS_CATALOG[0]);
  assert.deepEqual(
    [weapon.type, weapon.system.category, weapon.system.damageDice, weapon.system.parryDifficulty],
    ["equipment", "weapon", WEAPONS_CATALOG[0].damage, WEAPONS_CATALOG[0].parryDifficulty]
  );
  const armor = buildArmorItem(ARMORS_CATALOG[0]);
  assert.deepEqual(
    [armor.system.category, armor.system.absorption, armor.system.durability, armor.system.maxDurability],
    ["armor", ARMORS_CATALOG[0].absorption, ARMORS_CATALOG[0].durability, ARMORS_CATALOG[0].durability]
  );
  const shield = buildShieldItem(SHIELDS_CATALOG[0]);
  assert.deepEqual([shield.system.category, shield.system.blockBonus], ["shield", SHIELDS_CATALOG[0].blockBonus]);
  const power = buildPowerItem(POWERS_CATALOG[0]);
  assert.deepEqual([power.type, power.system.kind, power.system.damageDice, power.system.resist], ["power", "magic", POWERS_CATALOG[0].damage, POWERS_CATALOG[0].resist]);

  for (const built of [talent, knowledge, advantage, weapon, armor, shield, power]) {
    assert.ok(built.img.startsWith(ICON_ROOT), built.name);
    assert.ok(iconExists(built.img), `missing icon ${built.img}`);
  }
});

/* -------------------------------------------- */
/*  Macros compendium                           */
/* -------------------------------------------- */

test("macros compendium: declared in system.json, 7 script sources, every command maps to an exported macro", () => {
  const manifest = JSON.parse(readFileSync(join(ROOT, "system.json"), "utf8"));
  const pack = manifest.packs.find((entry) => entry.name === MACRO_PACK);
  assert.deepEqual(
    { name: pack?.name, type: pack?.type, path: pack?.path, system: pack?.system },
    { name: "macros", type: "Macro", path: "packs/macros", system: "brumas-rpg" }
  );

  const dir = join(ROOT, "packs", "_source", MACRO_PACK);
  const files = readdirSync(dir).filter((file) => file.endsWith(".json"));
  assert.equal(files.length, 7);
  const ids = new Set();
  const commands = new Set();
  for (const file of files) {
    const doc = JSON.parse(readFileSync(join(dir, file), "utf8"));
    assert.equal(doc._key, `!macros!${doc._id}`, file);
    assert.ok(!ids.has(doc._id), `duplicate id ${doc._id}`);
    ids.add(doc._id);
    assert.equal(doc.type, "script", file);
    assert.equal(doc.scope, "global", file);
    assert.ok(iconExists(doc.img), `missing macro icon ${doc.img}`);
    const match = doc.command.match(/^game\.brumas\.macros\.(\w+)\(\);$/);
    assert.ok(match, `unexpected command in ${file}: ${doc.command}`);
    assert.equal(typeof macros[match[1]], "function", `${match[1]} is not exported by module/macros.mjs`);
    commands.add(match[1]);
  }
  assert.deepEqual([...commands].sort(), ["createEquipment", "createKnowledge", "createPeculiarity", "createPower", "createTalent", "exportBugJournal", "manageCharacter"]);

  const wiring = readFileSync(join(ROOT, "module", "brumas.mjs"), "utf8");
  assert.match(wiring, /import \* as macros from ['"]\.\/macros\.mjs['"]/);
  assert.match(wiring, /game\.brumas = \{\s*rules,\s*BrumasRoll,\s*macros\b/);
});

/* -------------------------------------------- */
/*  DialogV2 flows (mock Foundry)               */
/* -------------------------------------------- */

function installFoundry({ response = null } = {}) {
  const state = { notices: [], dialog: null, formFields: null, response, created: [], nextId: 1 };
  globalThis.ui = {
    notifications: {
      info: (message) => state.notices.push(["info", message]),
      warn: (message) => state.notices.push(["warn", message]),
      error: (message) => state.notices.push(["error", message])
    }
  };
  globalThis.CONFIG = {
    BRUMAS,
    Item: {
      documentClass: {
        create: async (data) => {
          const created = { ...data, id: `world-item-${state.nextId++}` };
          state.created.push(created);
          return created;
        }
      }
    }
  };
  globalThis.foundry = {
    applications: {
      api: {
        DialogV2: {
          wait: async (options) => {
            state.dialog = options;
            return state.response;
          }
        }
      },
      ux: {
        FormDataExtended: class {
          constructor(form) {
            state.formFields = form.fields;
            this.object = form.fields;
          }
        }
      }
    }
  };
  globalThis.game = {
    i18n: { localize: (key) => key, format: (key, data) => `${key} ${JSON.stringify(data)}` }
  };
  return state;
}

test("macro dialog is themed, reads FormDataExtended, has no actor selector and cancel resolves null", async () => {
  const state = installFoundry();
  assert.equal(await macros.createTalent(), null);
  const dialog = state.dialog;
  assert.ok(dialog);
  assert.deepEqual(dialog.classes, ["brumas", "brumas-dialog"]);
  assert.equal(dialog.window.title, "BRUMAS.Macro.talentTitle");
  assert.equal(dialog.buttons[0].default, true);
  assert.equal(dialog.buttons[0].label, "BRUMAS.Macro.create");
  assert.doesNotMatch(dialog.content, /actorId|Personagem|Character/);
  const fields = { talent: "occult", level: "2" };
  assert.deepEqual(dialog.buttons[0].callback({}, { form: { fields } }), fields);
  assert.equal(state.formFields, fields);
  assert.equal(dialog.buttons[1].callback(), null);
  assert.equal(state.created.length, 0);
  assert.equal(state.notices.length, 0);
});

test("createTalent: creates a world Talent Item, clamps level and rejects missing keys", async () => {
  const state = installFoundry({ response: { talent: "occult", level: "9" } });
  const created = await macros.createTalent();
  assert.equal(state.created.length, 1);
  assert.equal(created, state.created[0]);
  assert.deepEqual(
    { type: created.type, name: created.name, img: created.img, system: created.system },
    buildTalentItem(TALENT_CATALOG.find((entry) => entry.key === "occult"), { level: 5 })
  );
  assert.ok(state.notices.some(([kind, message]) => kind === "info" && message.includes("BRUMAS.Macro.created")));
  assert.match(state.dialog.content, /name="talent"/);
  assert.match(state.dialog.content, /name="level" value="1" min="1" max="5"/);
  assert.doesNotMatch(state.dialog.content, /actorId/);

  const invalidState = installFoundry({ response: { talent: "bogus", level: 1 } });
  assert.equal(await macros.createTalent(), null);
  assert.equal(invalidState.created.length, 0);
});

test("createPeculiarity: creates world Items from catalog or custom data with escaped description", async () => {
  const state = installFoundry({ response: { model: "dis:0" } });
  const fromCatalog = await macros.createPeculiarity();
  assert.equal(state.created.length, 1);
  assert.equal(fromCatalog, state.created[0]);
  assert.deepEqual(
    { type: fromCatalog.type, name: fromCatalog.name, img: fromCatalog.img, system: fromCatalog.system },
    buildPeculiarityItem(DISADVANTAGES_CATALOG[0])
  );
  assert.match(state.dialog.content, /value="adv:0"/);
  assert.match(state.dialog.content, /value="dis:0"/);
  assert.equal((state.dialog.content.match(/value="adv:/g) ?? []).length, ADVANTAGES_CATALOG.length);
  assert.equal((state.dialog.content.match(/value="dis:/g) ?? []).length, DISADVANTAGES_CATALOG.length);
  assert.doesNotMatch(state.dialog.content, /actorId/);

  const customState = installFoundry({
    response: {
      model: "custom",
      name: "  Marca Sombria  ",
      kind: "disadvantage",
      attribute: "esp",
      cost: "12",
      description: "<b>perigo</b>"
    }
  });
  const custom = await macros.createPeculiarity();
  assert.equal(custom, customState.created[0]);
  assert.equal(custom.type, "peculiarity");
  assert.equal(custom.name, "Marca Sombria");
  assert.equal(custom.img, CONFIG.BRUMAS.icons.items.peculiarity);
  assert.deepEqual(custom.system, {
    kind: "disadvantage",
    attribute: "esp",
    cost: 12,
    description: "<p>&lt;b&gt;perigo&lt;/b&gt;</p>"
  });
  assert.ok(customState.notices.some(([kind, message]) => kind === "info" && message.includes("BRUMAS.Macro.created")));

  const unnamedState = installFoundry({ response: { model: "custom", name: "   " } });
  assert.equal(await macros.createPeculiarity(), null);
  assert.equal(unnamedState.created.length, 0);
  assert.ok(unnamedState.notices.some(([kind, message]) => kind === "warn" && message.includes("BRUMAS.Macro.nameRequired")));

  const missingState = installFoundry({ response: { model: "adv:999" } });
  assert.equal(await macros.createPeculiarity(), null);
  assert.equal(missingState.created.length, 0);
});

test("createKnowledge: creates world Items from catalog or custom NT/NF/NS/High Fantasy", async () => {
  const state = installFoundry({ response: { model: "k:1", level: "3" } });
  const fromCatalog = await macros.createKnowledge();
  assert.equal(state.created.length, 1);
  assert.equal(fromCatalog, state.created[0]);
  assert.deepEqual(
    { type: fromCatalog.type, name: fromCatalog.name, img: fromCatalog.img, system: fromCatalog.system },
    buildKnowledgeItem(KNOWLEDGE_CATALOG[1], { level: 3 })
  );
  assert.match(state.dialog.content, /name="nt"/);
  assert.match(state.dialog.content, /name="nf"/);
  assert.match(state.dialog.content, /name="ns"/);
  assert.match(state.dialog.content, /name="highFantasy"/);
  assert.equal((state.dialog.content.match(/value="k:\d+"/g) ?? []).length, KNOWLEDGE_CATALOG.length);
  assert.doesNotMatch(state.dialog.content, /actorId/);

  const customState = installFoundry({
    response: {
      model: "custom",
      name: "Runas",
      level: "2",
      attribute: "md",
      nt: "4",
      nf: "2",
      ns: "1",
      highFantasy: "on",
      description: "Sistema de escrita"
    }
  });
  const custom = await macros.createKnowledge();
  assert.equal(custom, customState.created[0]);
  assert.equal(custom.type, "knowledge");
  assert.equal(custom.img, CONFIG.BRUMAS.icons.items.knowledge);
  assert.deepEqual(custom.system, {
    level: 2,
    attribute: "md",
    nt: 4,
    nf: 2,
    ns: 1,
    highFantasy: true,
    description: "<p>Sistema de escrita</p>"
  });
  assert.ok(customState.notices.some(([kind, message]) => kind === "info" && message.includes("BRUMAS.Macro.created")));

  const clampedState = installFoundry({
    response: { model: "custom", name: "Sem Atributo", level: "0", attribute: "bogus", nt: "99", nf: "-5", ns: "abc" }
  });
  const clamped = await macros.createKnowledge();
  assert.deepEqual(clamped.system, {
    level: 1,
    attribute: "",
    nt: 9,
    nf: 0,
    ns: 0,
    highFantasy: false,
    description: ""
  });
  assert.equal(clampedState.created.length, 1);
});

test("createEquipment: creates world Items from catalog weapon/armor/shield or custom category", async () => {
  const cases = [
    ["w:0", WEAPONS_CATALOG[0], buildWeaponItem(WEAPONS_CATALOG[0])],
    ["a:0", ARMORS_CATALOG[0], buildArmorItem(ARMORS_CATALOG[0])],
    ["s:0", SHIELDS_CATALOG[0], buildShieldItem(SHIELDS_CATALOG[0])]
  ];
  for (const [model, , expected] of cases) {
    const state = installFoundry({ response: { model } });
    const created = await macros.createEquipment();
    assert.equal(state.created.length, 1, model);
    assert.equal(created, state.created[0], model);
    assert.deepEqual(
      { type: created.type, name: created.name, img: created.img, system: created.system },
      expected,
      model
    );
    assert.match(state.dialog.content, /value="w:0"/);
    assert.match(state.dialog.content, /value="a:0"/);
    assert.match(state.dialog.content, /value="s:0"/);
    assert.doesNotMatch(state.dialog.content, /actorId/);
    assert.ok(state.notices.some(([kind, message]) => kind === "info" && message.includes("BRUMAS.Macro.created")));
  }

  const customState = installFoundry({
    response: { model: "custom", name: "Corda", category: "tool", description: "10 m" }
  });
  const custom = await macros.createEquipment();
  assert.equal(custom, customState.created[0]);
  assert.equal(custom.type, "equipment");
  assert.equal(custom.img, CONFIG.BRUMAS.icons.items.equipmentCategories.tool);
  assert.deepEqual(custom.system, { category: "tool", description: "<p>10 m</p>" });
  assert.ok(customState.notices.some(([kind, message]) => kind === "info" && message.includes("BRUMAS.Macro.created")));

  const fallbackState = installFoundry({
    response: { model: "custom", name: "Tralha", category: "bogus" }
  });
  const fallback = await macros.createEquipment();
  assert.equal(fallback.system.category, "item");
  assert.equal(fallback.img, CONFIG.BRUMAS.icons.items.equipmentCategories.item);
  assert.equal(fallbackState.created.length, 1);

  const missingState = installFoundry({ response: { model: "w:999" } });
  assert.equal(await macros.createEquipment(), null);
  assert.equal(missingState.created.length, 0);
});

test("createPower: creates world Items from catalog power or custom power with fallback Talent", async () => {
  const state = installFoundry({ response: { model: "p:0" } });
  const fromCatalog = await macros.createPower();
  assert.equal(state.created.length, 1);
  assert.equal(fromCatalog, state.created[0]);
  assert.deepEqual(
    { type: fromCatalog.type, name: fromCatalog.name, img: fromCatalog.img, system: fromCatalog.system },
    buildPowerItem(POWERS_CATALOG[0])
  );
  assert.equal((state.dialog.content.match(/value="p:\d+"/g) ?? []).length, POWERS_CATALOG.length);
  assert.doesNotMatch(state.dialog.content, /actorId/);

  const customState = installFoundry({
    response: { model: "custom", name: "Sopro", talent: "bogus", description: "Vento" }
  });
  const custom = await macros.createPower();
  assert.equal(custom, customState.created[0]);
  assert.equal(custom.type, "power");
  assert.equal(custom.img, CONFIG.BRUMAS.icons.items.power);
  assert.deepEqual(custom.system, {
    kind: "magic",
    talent: "occult",
    description: "<p>Vento</p>"
  });
  assert.ok(customState.notices.some(([kind, message]) => kind === "info" && message.includes("BRUMAS.Macro.created")));

  const missingState = installFoundry({ response: { model: "p:999" } });
  assert.equal(await macros.createPower(), null);
  assert.equal(missingState.created.length, 0);
});

test("createTalent is GM-only and manageCharacter applies editMode, active, XP and PC deltas", async () => {
  const nonGm = installFoundry({ response: { talent: "combat", level: "1" } });
  globalThis.game.user = { isGM: false };
  assert.equal(await macros.createTalent(), null);
  assert.equal(nonGm.created.length, 0);
  assert.ok(nonGm.notices.some(([kind, msg]) => kind === "warn" && msg.includes("BRUMAS.Error.gmOnlyTalent")));

  assert.equal(await macros.manageCharacter(), null);
  assert.ok(nonGm.notices.some(([kind, msg]) => kind === "warn" && msg.includes("BRUMAS.Error.gmOnlyAction")));

  const updates = [];
  const hero = {
    id: "hero-1",
    name: "Lia",
    type: "character",
    system: { editMode: false, active: false, xp: 100, resources: { pc: { value: 2 } } },
    update: async (patch) => updates.push(patch)
  };
  const gmState = installFoundry({
    response: { actorId: "hero-1", editMode: true, active: true, xpDelta: "150", pcDelta: "2" }
  });
  globalThis.game.user = { isGM: true };
  globalThis.game.actors = [hero];

  const result = await macros.manageCharacter();
  assert.equal(result.actor, hero);
  assert.deepEqual(updates, [{
    "system.editMode": true,
    "system.active": true,
    "system.xp": 250,
    "system.resources.pc.value": 4
  }]);
  assert.match(gmState.dialog.content, /name="editMode"/);
  assert.match(gmState.dialog.content, /name="active"/);
  assert.match(gmState.dialog.content, /name="xpDelta"/);
  assert.match(gmState.dialog.content, /name="pcDelta"/);
  assert.ok(gmState.notices.some(([kind, msg]) => kind === "info" && msg.includes("BRUMAS.Macro.gmPanelApplied")));
});
