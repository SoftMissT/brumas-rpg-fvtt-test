// Acervo Narrativo: entradas do setting de mundo, lógica pura do puzzle + fiação estática do painel próprio.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import {
  ACERVO_ICONS,
  acervoAccentColor,
  acervoPuzzleLayout,
  connectAcervoNodes,
  deleteAcervoEntry,
  emptyAcervoPuzzleState,
  filterAcervoEntries,
  filterAcervoForUser,
  isAcervoPuzzleActive,
  isAcervoPuzzleSolved,
  normalizeAcervoEntry,
  parseAcervoPairs,
  upsertAcervoEntry,
} from "../module/rules/acervo.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (file) => readFileSync(join(ROOT, file), "utf8");

test("parseAcervoPairs: one pair per line, ignores blanks, comments, self-links and duplicates", () => {
  const { nodes, edges } = parseAcervoPairs(`
    # enigma do terminal
    Lua | Sol
    Mar | Onda

    Lua | Sol
    Sol | Lua
    Sino | Sino
    linha inválida
  `);
  assert.deepEqual(nodes.map((node) => node.id), ["Lua", "Sol", "Mar", "Onda"]);
  assert.deepEqual(edges, [
    { a: "Lua", b: "Sol" },
    { a: "Mar", b: "Onda" },
  ]);
  assert.equal(parseAcervoPairs("").edges.length, 0);
  assert.equal(isAcervoPuzzleActive("Lua | Lua"), false);
  assert.equal(isAcervoPuzzleActive("Lua | Sol"), true);
});

test("acervoPuzzleLayout: lays nodes on a circle in percent, clockwise from the top", () => {
  const layout = acervoPuzzleLayout([
    { id: "a", label: "A" },
    { id: "b", label: "B" },
    { id: "c", label: "C" },
    { id: "d", label: "D" },
  ]);
  assert.deepEqual(layout.map((node) => [node.x, node.y]), [
    [50, 8],
    [92, 50],
    [50, 92],
    [8, 50],
  ]);
  assert.equal(acervoPuzzleLayout([]).length, 0);
});

test("connectAcervoNodes: select, link, unlink the same pair, and switch selection", () => {
  let state = connectAcervoNodes(emptyAcervoPuzzleState(), "Lua");
  assert.equal(state.selected, "Lua");
  assert.deepEqual(state.edges, []);

  state = connectAcervoNodes(state, "Sol");
  assert.equal(state.selected, null);
  assert.deepEqual(state.edges, [{ a: "Lua", b: "Sol" }]);

  // Same pair again removes the link (undo a wrong connection).
  state = connectAcervoNodes(connectAcervoNodes(state, "Sol"), "Lua");
  assert.deepEqual(state.edges, []);

  // Clicking the selected node deselects it.
  const selected = connectAcervoNodes(state, "Mar");
  assert.equal(connectAcervoNodes(selected, "Mar").selected, null);
});

test("isAcervoPuzzleSolved: matches the solution regardless of order and direction", () => {
  const solution = [
    { a: "Lua", b: "Sol" },
    { a: "Mar", b: "Onda" },
  ];
  let state = emptyAcervoPuzzleState();
  state = connectAcervoNodes(connectAcervoNodes(state, "Onda"), "Mar");
  state = connectAcervoNodes(connectAcervoNodes(state, "Lua"), "Sol");
  assert.equal(isAcervoPuzzleSolved(state, solution), true);
  assert.equal(isAcervoPuzzleSolved(state, [solution[0]]), false);

  const wrong = connectAcervoNodes(connectAcervoNodes(emptyAcervoPuzzleState(), "Lua"), "Mar");
  assert.equal(isAcervoPuzzleSolved(wrong, solution), false);
});

test("acervoAccentColor only accepts #RRGGBB", () => {
  assert.equal(acervoAccentColor(" #D9B25F "), "#D9B25F");
  assert.equal(acervoAccentColor("red; background:url(x)"), "");
  assert.equal(acervoAccentColor(""), "");
});

test("normalizeAcervoEntry fills every field and rejects unknown choices", () => {
  const entry = normalizeAcervoEntry({
    name: "  Terminal 7 ",
    presentation: "hologram",
    theme: "neon",
    animation: "spin",
    framing: "stretch",
    markerColor: "red; x",
    visibility: "secret",
    imageUrl: " https://example.test/x.png ",
    content: "<p>O farol</p>",
    puzzle: { prompt: "  Ligue  ", pairs: " Lua | Sol \n Mar | Onda " },
  });
  assert.match(entry.id, /^acervo-/);
  assert.equal(entry.name, "Terminal 7");
  assert.equal(entry.presentation, "standard");
  assert.equal(entry.theme, "default");
  assert.equal(entry.animation, "none");
  assert.equal(entry.framing, "cover");
  assert.equal(entry.markerColor, "");
  assert.equal(entry.visibility, "gmOnly");
  assert.equal(entry.imageUrl, "https://example.test/x.png");
  assert.equal(entry.content, "<p>O farol</p>");
  assert.equal(entry.puzzle.prompt, "Ligue");
  assert.equal(entry.puzzle.pairs, "Lua | Sol \n Mar | Onda");
  assert.equal(typeof entry.updatedAt, "number");
  assert.equal(normalizeAcervoEntry({ markerColor: "#7FD9A6" }).markerColor, "#7FD9A6");
});

test("upsertAcervoEntry inserts new entries first and updates by id keeping untouched fields", () => {
  const first = upsertAcervoEntry([], {
    name: "A",
    visibility: "public",
    presentation: "terminal",
  });
  assert.equal(first.length, 1);
  const id = first[0].id;

  const updated = upsertAcervoEntry(first, {
    id,
    name: "A2",
    content: "<p>x</p>",
    puzzle: { prompt: "p", pairs: "Lua | Sol" },
  });
  assert.equal(updated.length, 1);
  assert.equal(updated[0].id, id);
  assert.equal(updated[0].name, "A2");
  assert.equal(updated[0].visibility, "public");
  assert.equal(updated[0].presentation, "terminal");
  assert.equal(updated[0].content, "<p>x</p>");
  assert.equal(updated[0].puzzle.pairs, "Lua | Sol");

  const withSecond = upsertAcervoEntry(updated, { name: "B" });
  assert.equal(withSecond.length, 2);
  assert.equal(withSecond[0].name, "B");
  assert.equal(withSecond[1].id, id);
});

test("normalizeAcervoEntry covers content type, icon, system, tags, commands and players", () => {
  const entry = normalizeAcervoEntry({
    name: "X",
    contentType: "clue",
    visibility: "selected",
    playerIds: ["u1", " u2 ", "u1", ""],
    icon: "fa-key",
    systemName: "  ORION-7 ",
    tags: "Farol, cofre, farol, , pista",
    commands: "scan\nunlock\n\nscan",
    obs: true,
  });
  assert.equal(entry.contentType, "clue");
  assert.equal(entry.visibility, "selected");
  assert.deepEqual(entry.playerIds, ["u1", "u2"]);
  assert.equal(entry.icon, "fa-key");
  assert.equal(entry.systemName, "ORION-7");
  assert.deepEqual(entry.tags, ["Farol", "cofre", "pista"]);
  assert.deepEqual(entry.commands, ["scan", "unlock"]);
  // OBS foi removido do Acervo: o campo não entra no registro normalizado.
  assert.equal("obs" in entry, false);

  const fallback = normalizeAcervoEntry({
    icon: "fa-nope",
    contentType: "video",
    tags: ["  ", "a"],
    commands: ["x"],
  });
  assert.equal(fallback.icon, "");
  assert.equal(fallback.contentType, "document");
  assert.deepEqual(fallback.tags, ["a"]);
  assert.deepEqual(fallback.commands, ["x"]);
  assert.ok(ACERVO_ICONS.includes("fa-key"));
});

test("filterAcervoForUser respects hidden, gmOnly, public and selected players", () => {
  const entries = [
    normalizeAcervoEntry({ id: "pub", name: "Público", visibility: "public" }),
    normalizeAcervoEntry({ id: "gm", name: "Segredo", visibility: "gmOnly" }),
    normalizeAcervoEntry({ id: "hid", name: "Oculto", visibility: "hidden" }),
    normalizeAcervoEntry({ id: "sel", name: "Só Ana", visibility: "selected", playerIds: ["ana"] }),
  ];
  assert.deepEqual(filterAcervoForUser(entries, { isGM: false, userId: "bia" }).map((e) => e.id), ["pub"]);
  assert.deepEqual(filterAcervoForUser(entries, { isGM: false, userId: "ana" }).map((e) => e.id), ["pub", "sel"]);
  assert.deepEqual(filterAcervoForUser(entries, { isGM: true }).map((e) => e.id), ["pub", "gm", "hid", "sel"]);
  assert.deepEqual(filterAcervoForUser(entries, { isGM: false }).map((e) => e.id), ["pub"]);
  assert.deepEqual(filterAcervoForUser(null, { isGM: true }), []);
  assert.deepEqual(deleteAcervoEntry(entries, "pub").map((e) => e.id), ["gm", "hid", "sel"]);
});

test("filterAcervoEntries searches name, system, tags and commands without accents", () => {
  const list = [
    normalizeAcervoEntry({ id: "a", name: "Farol", systemName: "ORION-7", tags: "pista, mar" }),
    normalizeAcervoEntry({ id: "b", name: "Cofre", commands: "scan\nunlock" }),
  ];
  assert.deepEqual(filterAcervoEntries(list, "orion").map((e) => e.id), ["a"]);
  assert.deepEqual(filterAcervoEntries(list, "PISTA").map((e) => e.id), ["a"]);
  assert.deepEqual(filterAcervoEntries(list, "unlock").map((e) => e.id), ["b"]);
  assert.deepEqual(filterAcervoEntries(list, "nada").map((e) => e.id), []);
  assert.equal(filterAcervoEntries(list, "").length, 2);
});

test("acervo prototype panel stays backed by the world setting until PM while P2 subtype is declared", () => {
  const manifest = JSON.parse(read("system.json"));
  assert.ok(manifest.documentTypes?.JournalEntryPage?.["acervo-narrativo.conteudo"]);
  const entry = read("module/brumas.mjs");
  assert.match(entry, /game\.settings\.register\(SYSTEM_ID, 'acervo',/);
  assert.match(entry, /refreshOpenAcervoPanel\(\)/);
  assert.doesNotMatch(entry, /BrumasAcervoData|BrumasAcervoSheet/);
  assert.match(entry, /templates\/app\/acervo-panel\.hbs/);

  const panel = read("module/sheets/acervo-panel.mjs");
  assert.match(panel, /extends HandlebarsApplicationMixin\(ApplicationV2\)/);
  assert.match(panel, /export function openAcervoPanel\(/);
  assert.doesNotMatch(panel, /JournalEntry|JournalPageSheet|from ['"]react['"]|from ['"]konva|from ['"]tiptap/);

  const tpl = read("templates/app/acervo-panel.hbs");
  assert.match(tpl, /<prose-mirror name="content"/);
  assert.match(tpl, /data-action="editEntry"/);
  assert.match(tpl, /data-action="deleteEntry"/);
  for (const field of ['contentType', 'visibility', 'systemName', 'tags', 'commands', 'icon']) {
    assert.match(tpl, new RegExp(`name="${field}"`), `edit field ${field}`);
  }
  assert.doesNotMatch(tpl, /name="obs"|acervo\.obs|chip--obs/, 'OBS option was removed from the Acervo');
  assert.match(tpl, /data-acervo-player=/);
  assert.match(tpl, /brumas-acervo-icon-grid/);

  const hub = read("module/sheets/grimorio-hub-sheet.mjs");
  assert.match(hub, /openAcervoPanel\(/);
  assert.match(hub, /ACERVO_SETTING/);
  assert.match(read("templates/app/grimorio-hub.hbs"), /data-action="openAcervo" data-entry-id=/);
});
