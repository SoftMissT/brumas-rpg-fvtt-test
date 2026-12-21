import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import {
  DSN_COLORSETS,
  DSN_SYSTEM_DARK,
  DSN_SYSTEM_LIGHT,
  FACE_KEYS,
  applyDiceAppearance,
  buildFacePaths,
  getDiceAppearance,
  registerDiceSoNice
} from "../module/dice/dice-so-nice.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

test("FACE_KEYS maps d12 values 1..12 in exact official order", () => {
  assert.equal(FACE_KEYS.length, 12);
  assert.equal(FACE_KEYS[0], "critical-failure");
  assert.deepEqual(FACE_KEYS.slice(1, 7), Array(6).fill("failure"));
  assert.deepEqual(FACE_KEYS.slice(7, 11), Array(4).fill("success"));
  assert.equal(FACE_KEYS[11], "extraordinary");
});

test("all referenced dice textures exist on disk", () => {
  for (const folder of ["labels", "labels-light", "bump", "emissive"]) {
    const paths = buildFacePaths(folder);
    assert.equal(paths.length, 12);
    for (const relPath of paths) {
      const localPath = join(ROOT, relPath.replace(/^systems\/brumas-rpg\//, ""));
      assert.ok(existsSync(localPath), `missing texture: ${relPath}`);
    }
  }
});

/** Full appearance expected for a colorset: every attribute fixed so player settings cannot restyle it. */
const locked = (key) => {
  const { id, system, foreground, background, outline, edge } = DSN_COLORSETS[key];
  return { colorset: id, system, foreground, background, outline, edge, texture: "none", material: "plastic", font: "Signika" };
};

test("getDiceAppearance locks the four official sources; Narrator reuses Advantage; unknown is ignored", () => {
  assert.deepEqual(getDiceAppearance("talent"), locked("talent"));
  assert.equal(getDiceAppearance("talent").system, DSN_SYSTEM_DARK);
  assert.deepEqual(getDiceAppearance("knowledge"), locked("knowledge"));
  assert.equal(getDiceAppearance("knowledge").system, DSN_SYSTEM_LIGHT);
  assert.deepEqual(getDiceAppearance("advantage"), locked("advantage"));
  assert.deepEqual(getDiceAppearance("bonus"), locked("bonus"));
  // Narrator color pending the operator's decision: same dice as Advantage for now.
  assert.deepEqual(getDiceAppearance("narrator"), locked("advantage"));
  assert.equal(getDiceAppearance("unknown"), null);
  assert.equal(getDiceAppearance(undefined), null);
});

test("applyDiceAppearance sets appearance on flavored die terms without touching others", () => {
  const terms = [
    { options: { flavor: "talent" } },
    { options: { flavor: "knowledge" } },
    { options: { flavor: "narrator" } },
    { options: { flavor: "unknown" } },
    { operator: "+" }
  ];
  applyDiceAppearance(terms);
  assert.deepEqual(terms[0].options.appearance, locked("talent"));
  assert.deepEqual(terms[1].options.appearance, locked("knowledge"));
  assert.deepEqual(terms[2].options.appearance, locked("advantage"));
  assert.equal(terms[3].options.appearance, undefined);
  assert.equal(terms[4].options, undefined);
});

test("conflict, attack and armor rolls all go through fromPool -> applyDiceAppearance", async () => {
  const { readFileSync } = await import("node:fs");
  const roll = readFileSync(join(ROOT, "module", "rolls", "brumas-roll.mjs"), "utf8");
  assert.match(roll, /static fromPool\([\s\S]*?applyDiceAppearance\(roll\.terms\)/);
  const actor = readFileSync(join(ROOT, "module", "documents", "actor.mjs"), "utf8");
  // #buildConflictRoll (Conflict Test and Weapon/Power attack) and rollArmorResistance.
  assert.equal((actor.match(/BrumasRoll\.fromPool\(/g) ?? []).length, 2);
  assert.match(actor, /rollItemAttack[\s\S]*?this\.#buildConflictRoll\(/);
});

test("registerDiceSoNice registers both systems, d12 presets and all four colorsets", () => {
  const systems = [];
  const presets = [];
  const colorsets = [];
  const dice3d = {
    addSystem: (sys, mode) => systems.push({ sys, mode }),
    addDicePreset: preset => presets.push(preset),
    addColorset: (cs, mode) => colorsets.push({ cs, mode })
  };

  registerDiceSoNice(dice3d, key => key);

  assert.equal(systems.length, 2);
  assert.deepEqual(systems.map(s => s.sys.id), [DSN_SYSTEM_DARK, DSN_SYSTEM_LIGHT]);
  assert.equal(presets.length, 2);
  for (const preset of presets) {
    assert.equal(preset.type, "d12");
    assert.equal(preset.labels.length, 12);
    assert.equal(preset.bumpMaps.length, 12);
    assert.equal(preset.emissiveMaps.length, 12);
  }
  assert.equal(colorsets.length, Object.keys(DSN_COLORSETS).length);
  assert.deepEqual(
    colorsets.map(c => c.cs.name),
    ["brumas-talent", "brumas-knowledge", "brumas-advantage", "brumas-bonus"]
  );
  // Hidden from the players' colorset picker; full look fixed; systems stay visible (no documented option).
  for (const { cs, mode } of colorsets) {
    assert.equal(cs.visibility, "hidden", `${cs.name} must be hidden`);
    assert.equal(mode, "no");
    for (const field of ["foreground", "background", "outline", "edge", "texture", "material", "font"]) {
      assert.ok(cs[field], `${cs.name}.${field} must be set`);
    }
  }
  for (const { sys, mode } of systems) {
    assert.equal(sys.visibility, undefined);
    assert.equal(mode, "default");
  }
});
