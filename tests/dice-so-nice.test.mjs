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

test("getDiceAppearance maps the four official sources and ignores narrator/unknown", () => {
  assert.deepEqual(getDiceAppearance("talent"), { colorset: "brumas-talent", system: DSN_SYSTEM_DARK });
  assert.deepEqual(getDiceAppearance("knowledge"), { colorset: "brumas-knowledge", system: DSN_SYSTEM_LIGHT });
  assert.deepEqual(getDiceAppearance("advantage"), { colorset: "brumas-advantage", system: DSN_SYSTEM_DARK });
  assert.deepEqual(getDiceAppearance("bonus"), { colorset: "brumas-bonus", system: DSN_SYSTEM_DARK });
  assert.equal(getDiceAppearance("narrator"), null);
  assert.equal(getDiceAppearance("unknown"), null);
});

test("applyDiceAppearance sets appearance on flavored die terms without touching others", () => {
  const terms = [
    { options: { flavor: "talent" } },
    { options: { flavor: "knowledge" } },
    { options: { flavor: "narrator" } },
    { operator: "+" }
  ];
  applyDiceAppearance(terms);
  assert.deepEqual(terms[0].options.appearance, { colorset: "brumas-talent", system: DSN_SYSTEM_DARK });
  assert.deepEqual(terms[1].options.appearance, { colorset: "brumas-knowledge", system: DSN_SYSTEM_LIGHT });
  assert.equal(terms[2].options.appearance, undefined);
  assert.equal(terms[3].options, undefined);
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
});
