// Skill catalog in CONFIG.BRUMAS against docs/rules-digest.md §9 (which transcribes brpg.pdf p.16-17).
// module/config.mjs is pure data: no Foundry stub needed.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { BRUMAS } from "../module/config.mjs";

const read = relative => readFileSync(new URL(relative, import.meta.url), "utf8");

/** Rows of the §9 table: {talent, key, name, tags}. */
function digestSkills() {
  const digest = read("../docs/rules-digest.md");
  const section = digest.slice(digest.indexOf("## 9."), digest.indexOf("## 10."));
  const rows = [];
  for (const line of section.split(/\r?\n/)) {
    const cells = line.split("|").slice(1, -1).map(cell => cell.trim());
    if (cells.length !== 4 || cells[0] === "Talent" || cells[0].startsWith("---")) continue;
    const [talent, key, name, tag] = cells;
    rows.push({ talent, key, name, tags: tag.split(" or ").map(attr => attr.toLowerCase()) });
  }
  return rows;
}

/** Look up a dotted key in a nested lang object. */
function lookup(lang, key) {
  return key.split(".").reduce((node, part) => node?.[part], lang);
}

test("p.16-17: catalog has exactly the skills of digest §9, same order, talent and attribute tag", () => {
  const expected = digestSkills();
  assert.equal(expected.length, 39, "digest §9 table should have 39 rows (8 + 8 + 9 + 8 + 6)");
  const actual = Object.entries(BRUMAS.skills).map(([key, skill]) => ({ talent: skill.talent, key, tags: skill.tags }));
  assert.deepEqual(actual, expected.map(({ talent, key, tags }) => ({ talent, key, tags })));
});

test("p.16-17: pt-BR skill names are the PDF names of digest §9", () => {
  const ptBR = JSON.parse(read("../lang/pt-br.json"));
  for (const { key, name } of digestSkills()) {
    assert.equal(lookup(ptBR, BRUMAS.skills[key].label), name, `name of ${key}`);
  }
});

test("p.8 + digest §11.1-11.2: skills per Talent as literally listed (Survival 9, Occult 6)", () => {
  const counts = {};
  for (const skill of Object.values(BRUMAS.skills)) counts[skill.talent] = (counts[skill.talent] ?? 0) + 1;
  assert.deepEqual(counts, { combat: 8, movement: 8, survival: 9, social: 8, occult: 6 });
});

test("p.4 + p.16: every skill belongs to a known Talent and tags known attributes", () => {
  for (const [key, skill] of Object.entries(BRUMAS.skills)) {
    assert.ok(skill.talent in BRUMAS.talents, `talent of ${key}`);
    assert.ok(skill.tags.length >= 1 && skill.tags.length <= 2, `tag size of ${key}`);
    for (const attr of skill.tags) assert.ok(attr in BRUMAS.attributes, `tag ${attr} of ${key}`);
  }
});
