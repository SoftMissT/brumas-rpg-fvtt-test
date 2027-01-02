// Static wiring checks: template actions exist on the sheets, drag rows carry ids, all templates are preloaded.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

function walk(dir, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (entry.name.endsWith(".hbs")) out.push(full);
  }
  return out;
}

const templates = walk(join(ROOT, "templates"));
const read = (file) => readFileSync(join(ROOT, file), "utf8");

function sheetActions() {
  const actions = new Map();
  const dirs = [join(ROOT, "module", "sheets"), join(ROOT, "scripts", "acervo", "apps")];
  for (const dir of dirs) {
    if (!existsSync(dir)) continue;
    for (const file of readdirSync(dir)) {
      if (!file.endsWith(".mjs")) continue;
      const source = readFileSync(join(dir, file), "utf8");
      for (const match of source.matchAll(/^\s+(\w+):\s+Brumas\w+Sheet\.#on\w+/gm)) {
        actions.set(match[1], file);
      }
    }
  }
  return actions;
}

test("every template data-action is declared by a sheet action (or is a Foundry built-in)", () => {
  const declared = sheetActions();
  const builtin = new Set(["editImage"]);
  const used = new Map();
  for (const template of templates) {
    const source = readFileSync(template, "utf8");
    for (const match of source.matchAll(/data-action="([^"]+)"/g)) {
      if (!used.has(match[1])) used.set(match[1], relative(ROOT, template));
      assert.ok(declared.has(match[1]) || builtin.has(match[1]), `${relative(ROOT, template)}: undeclared action ${match[1]}`);
    }
  }
  for (const [action, file] of declared) {
    assert.ok(used.has(action), `module/sheets/${file}: action ${action} is never used by a template`);
  }
  // Drag & drop entry points used by the player.
  for (const needed of ["rollTalent", "createTalent", "rollAttack", "rollArmor", "repairArmor", "upgradeKnowledge", "createItem"]) {
    assert.ok(used.has(needed), `missing template action ${needed}`);
  }
});

test("every draggable row carries data-item-id and the sheet handles Item drops", () => {
  for (const template of templates) {
    const lines = readFileSync(template, "utf8").split(/\r?\n/);
    lines.forEach((line, index) => {
      if (!/\bdraggable\b/.test(line)) return;
      assert.match(line, /data-item-id=/, `${relative(ROOT, template)}:${index + 1} draggable without data-item-id`);
    });
  }
  const actorSheet = read("module/sheets/actor-sheet.mjs");
  assert.match(actorSheet, /async _onDropItem\(event, item\)/);
  assert.match(actorSheet, /super\._onDropItem\(event, item\)/);
  assert.match(actorSheet, /brumas-drop-active/);
  assert.match(actorSheet, /talentDropStatus\(/);
  for (const template of ["templates/actor/character-sheet.hbs", "templates/actor/npc-sheet.hbs"]) {
    assert.match(read(template), /data-action="editImage"[^>]*|data-action="editImage"/, template);
  }
  const charTemplate = read("templates/actor/character-sheet.hbs");
  assert.match(charTemplate, /class="brumas-drop-banner"/);
  assert.match(charTemplate, /data-item-id="\{\{itemId\}\}"/);
  assert.match(charTemplate, /data-item-id="\{\{entry\.item\.id\}\}"/);
});

test("every .hbs template is preloaded by module/brumas.mjs", () => {
  const source = read("module/brumas.mjs");
  const listed = new Set([...source.matchAll(/systems\/brumas-rpg\/templates\/([^"']+\.hbs)/g)].map((match) => match[1]));
  const disk = new Set(templates.map((file) => relative(join(ROOT, "templates"), file).replaceAll("\\", "/")));
  for (const file of disk) assert.ok(listed.has(file), `template not preloaded: templates/${file}`);
  for (const file of listed) assert.ok(existsSync(join(ROOT, "templates", file)), `preloaded template missing: ${file}`);
});

test("new Item type `talent` is declared, registered and used by the character flow", () => {
  const manifest = JSON.parse(read("system.json"));
  assert.ok(manifest.documentTypes.Item.talent, "system.json documentTypes.Item.talent");
  assert.deepEqual(manifest.documentTypes.Item.talent.htmlFields, ["description"]);
  const entry = read("module/brumas.mjs");
  assert.match(entry, /talent: BrumasTalentData/);
  assert.match(entry, /types:\s*\[['"]talent['"],\s*['"]knowledge['"],\s*['"]peculiarity['"],\s*['"]equipment['"],\s*['"]power['"]\]/);
  const items = read("module/data/items.mjs");
  assert.match(items, /export class BrumasTalentData/);
  const character = read("module/data/character.mjs");
  assert.doesNotMatch(character, /talents: new SchemaField/);
  const actor = read("module/documents/actor.mjs");
  assert.match(actor, /getTalentItem\(/);
  assert.match(actor, /createEmbeddedDocuments\(["']Item["']/);
});

test("character sheet: HUD resource bars, category groups, grouped skills, 3D coins and card hand", () => {
  const charTemplate = read("templates/actor/character-sheet.hbs");
  const npcTemplate = read("templates/actor/npc-sheet.hbs");
  const extraCard = read("templates/chat/extra-card.hbs");
  const sheet = read("module/sheets/actor-sheet.mjs");
  const actor = read("module/documents/actor.mjs");

  // Game-style resource bars for PV/PB + GM-configurable World Custom Resource; PC is a read-only pill opening the Shop.
  assert.match(charTemplate, /{{#each resourceBars as \|res\|}}/);
  assert.match(charTemplate, /class="brumas-bar brumas-bar--\{\{res\.key\}\}\{\{#if res\.theme\}\} brumas-bar-theme--\{\{res\.theme\}\}\{\{\/if\}\}" role="progressbar"/);
  assert.match(charTemplate, /aria-valuenow="\{\{res\.ariaValue\}\}" aria-valuetext="\{\{res\.valueText\}\}"/);
  assert.match(charTemplate, /class="brumas-pc-pill" data-resource="pc"/);
  assert.match(charTemplate, /data-action="openShop"/);
  assert.match(charTemplate, /data-action="configureWorldResource"/);
  assert.match(sheet, /resourceBar\(value, max\)/);
  assert.match(sheet, /width:\s*798/);
  assert.match(sheet, /height:\s*928/);
  assert.match(sheet, /const pcResource = \{/);

  // System categories on the sheet and on the Talent skills.
  assert.match(charTemplate, /class="brumas-sheet-body brumas-character brumas-sheet--horizontal"/);
  assert.match(charTemplate, /class="brumas-spread"/);
  assert.match(charTemplate, /class="brumas-portrait-frame brumas-portrait-frame--tall"/);
  assert.match(charTemplate, /data-action="setPortraitUrl"/);
  assert.match(charTemplate, /data-action="viewItem"/);
  assert.match(charTemplate, /data-action="viewTalent"/);
  assert.match(
    read("module/brumas.mjs"),
    /templates\/dialog\/item-detail\.hbs/
  );
  assert.ok(existsSync(join(ROOT, "templates", "dialog", "item-detail.hbs")));
  for (const list of ["knowledgeGroups", "peculiarityGroups", "equipmentGroups", "powerGroups"]) {
    assert.match(charTemplate, new RegExp(`\\{\\{#each ${list} as \\|group\\|\\}\\}`), list);
    assert.ok(sheet.includes(list), `context ${list}`);
  }
  assert.match(charTemplate, /class="brumas-category" data-category="\{\{group\.key\}\}"/);
  assert.match(charTemplate, /class="brumas-category-title"/);
  assert.match(charTemplate, /{{#each skillGroups as \|group\|}}/);
  assert.match(charTemplate, /class="brumas-skill-group"/);
  assert.match(sheet, /groupSkillsByTags\(config\.skills, key\)/);
  assert.match(sheet, /groupByOrder\(/);
  assert.match(npcTemplate, /class="brumas-bar brumas-bar--pv" role="progressbar"/);
  assert.match(read("module/sheets/npc-sheet.mjs"), /pvBar:/);

  // Blender-rendered 3D coin sprites and the card hand/flip.
  assert.match(charTemplate, /brumas-coin-3d brumas-coin-3d--chaos/);
  assert.match(charTemplate, /brumas-coin-3d brumas-coin-3d--inspiration/);
  assert.match(charTemplate, /{{#each chaosPips as \|pip\|}}/);
  assert.match(charTemplate, /class="brumas-hand-slot brumas-hand-slot--filled brumas-card-theme--\{\{slot\.talentKey\}\}/);
  assert.match(charTemplate, /brumas-hand-slot--fresh/);
  assert.match(charTemplate, /class="brumas-card-inner"/);
  assert.match(charTemplate, /class="brumas-card-face-img" src="\{\{slot\.faceImg\}\}"/);
  assert.match(extraCard, /brumas-card-face brumas-card-face--chat/);
  assert.match(extraCard, /brumas-card-theme--\{\{talentKey\}\}/);
  assert.match(extraCard, /class="brumas-card-face-img brumas-card-face-img--chat" src="\{\{faceImg\}\}"/);
  assert.match(actor, /talentKey: card\.talent/);
  assert.match(actor, /faceImg: config\.cardFaces\?\.\[card\.id\]/);
  assert.match(actor, /guaranteedNote:/);
  assert.match(sheet, /_freshCardIndex/);
});

test("every clickable icon-only control has an accessible name", () => {
  for (const template of templates) {
    const source = readFileSync(template, "utf8");
    for (const match of source.matchAll(/<button\b[^>]*class="[^"]*brumas-icon-btn[^"]*"[^>]*>/g)) {
      assert.match(match[0], /aria-label="/, `${relative(ROOT, template)}: icon button without aria-label`);
    }
  }
});
