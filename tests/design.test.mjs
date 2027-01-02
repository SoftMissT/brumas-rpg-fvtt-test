// Design system guard: token contrast (WCAG AA) and motion/focus/select hygiene in styles/brumas.css.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { BRUMAS } from "../module/config.mjs";
import { existsSync, readdirSync } from "node:fs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const css = readFileSync(join(ROOT, "styles", "brumas.css"), "utf8");

function tokens() {
  const rootBlock = css.match(/:root\s*\{([\s\S]*?)\n\}/);
  assert.ok(rootBlock, ":root token block");
  const map = {};
  for (const match of rootBlock[1].matchAll(/--br-([a-z0-9-]+):\s*(#[0-9a-fA-F]{6})/g)) {
    map[match[1]] = match[2].toLowerCase();
  }
  return map;
}

function luminance(hex) {
  const channels = [1, 3, 5].map((index) => parseInt(hex.slice(index, index + 2), 16) / 255);
  const [r, g, b] = channels.map((value) =>
    value <= 0.03928 ? value / 12.92 : Math.pow((value + 0.055) / 1.055, 2.4)
  );
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(foreground, background) {
  const [light, dark] = [luminance(foreground), luminance(background)].sort((a, b) => b - a);
  return (light + 0.05) / (dark + 0.05);
}

test("design tokens: dark 'Grimório de Brumas' palette with AA contrast for text and controls", () => {
  const t = tokens();
  for (const token of [
    "ink", "ink-2", "panel", "gold", "gold-light", "text", "text-dim", "text-faint",
    "talent", "talent-soft", "knowledge", "advantage", "bonus", "danger", "focus"
  ]) {
    assert.match(t[token] ?? "", /^#[0-9a-f]{6}$/, `token --br-${token}`);
  }

  const pairs = [
    ["body text on panel", t.text, t.panel, 4.5],
    ["body text on window ink", t.text, t.ink, 4.5],
    ["dim text on panel", t["text-dim"], t.panel, 4.5],
    ["faint text on panel", t["text-faint"], t.panel, 4.5],
    ["faint text on ink", t["text-faint"], t.ink, 4.5],
    ["gold heading on panel", t.gold, t.panel, 4.5],
    ["gold-light heading on panel", t["gold-light"], t.panel, 4.5],
    ["talent accent text on panel", t["talent-soft"], t.panel, 4.5],
    ["primary button text", "#fbf5ff", "#6b1f9e", 4.5],
    ["primary button hover text", "#fbf5ff", "#7a27b4", 4.5],
    ["gold button text", "#1c1305", "#cfa24a", 4.5],
    ["danger button text", "#fff4f5", "#9c2136", 4.5],
    ["danger button hover text", "#fff4f5", "#c8324a", 4.5],
    ["advantage chip text", "#b3f7bb", t.panel, 4.5],
    ["disadvantage chip text", "#ffc1c9", t.panel, 4.5],
    ["bonus chip text", "#ffe08a", t.panel, 4.5],
    ["power chip text", "#e2c8ff", t.panel, 4.5],
    ["knowledge chip text", "#ece5d4", t.panel, 4.5],
    ["drop banner text", "#1a1206", "#fff1c4", 4.5],
    ["focus ring vs panel (UI 3:1)", t.focus, t.panel, 3],
    ["danger vs panel (UI 3:1)", t.danger, t.panel, 3],
    ["advantage vs panel (UI 3:1)", t.advantage, t.panel, 3]
  ];
  for (const [label, foreground, background, minimum] of pairs) {
    const ratio = contrast(foreground, background);
    assert.ok(ratio >= minimum, `${label}: ${ratio.toFixed(2)}:1 < ${minimum}:1 (${foreground} on ${background})`);
  }
});

test("stylesheet hygiene: focus-visible, reduced motion, dark native selects, no blanket transitions", () => {
  assert.match(css, /:focus-visible/);
  assert.match(css, /@media\s*\(prefers-reduced-motion:\s*reduce\)/);
  assert.match(css, /color-scheme:\s*dark/);
  assert.doesNotMatch(css, /transition:\s*all\b/);
  assert.doesNotMatch(css, /outline:\s*(none|0)\b/, "focus outline must never be removed without a replacement");
  // No external font/image requests: fonts come from Foundry and icons from assets/.
  assert.doesNotMatch(css, /@import|url\(\s*["']?https?:/i);
  assert.match(css, /\.brumas\s+\.brumas-sheet-body\s*>\s*\*\s*\{\s*flex-shrink:\s*0;/);
  assert.match(css, /input\.brumas-name/);
  assert.match(css, /input\.brumas-attr-input/);
  assert.match(css, /\.chat-message:has\(\.brumas-chat\)/);
  assert.match(css, /--br-font-display:\s*["']Modesto Condensed["'],\s*["']Amiri["']/);
  assert.match(css, /--br-font-serif:\s*["']Amiri["']/);
  assert.match(css, /--br-font-ui:\s*["']Signika["']/);
  // Every sheet/dialog surface painted by the stylesheet.
  for (const selector of [".brumas-sheet-body", ".brumas-hero", ".brumas-panel", ".brumas-talent", ".brumas-roster", ".brumas-roll-dialog", ".brumas-chat"]) {
    assert.ok(css.includes(selector), `missing style for ${selector}`);
  }
});

test("config icons: every shipped WebP path in CONFIG.BRUMAS.icons exists on disk", () => {
  const paths = [];
  const walk = (node) => {
    if (typeof node === "string") paths.push(node);
    else if (node && typeof node === "object") Object.values(node).forEach(walk);
  };
  walk(BRUMAS.icons);
  assert.ok(paths.length >= 18);
  for (const relPath of paths) {
    assert.match(relPath, /^systems\/brumas-rpg\/assets\/icons\/icon_.+\.webp$/);
    assert.ok(existsSync(join(ROOT, relPath.replace(/^systems\/brumas-rpg\//, ""))), `missing icon ${relPath}`);
  }
  const icons = readdirSync(join(ROOT, "assets", "icons"));
  for (const required of [
    "icon_talent_combat.webp", "icon_talent_movement.webp", "icon_talent_survival.webp", "icon_talent_social.webp", "icon_talent_occult.webp",
    "icon_macro_knowledge.webp", "icon_macro_peculiarity.webp", "icon_macro_power.webp", "icon_macro_equipment.webp", "icon_macro_talent.webp",
    "icon_macro_gm_panel.webp", "icon_macro_bugs.webp",
    "icon_weapon.webp", "icon_armor.webp", "icon_shield.webp", "icon_item.webp", "icon_consumable.webp", "icon_tool.webp"
  ]) {
    assert.ok(icons.includes(required), `missing asset assets/icons/${required}`);
  }
});

test("HUD resource bars, category groups, 3D coin sprites and card flip styles are shipped", () => {
  for (const selector of [
    ".brumas-bar",
    ".brumas-bar--pv",
    ".brumas-bar--pv[data-state='full']",
    ".brumas-bar--pv[data-state='high']",
    ".brumas-bar--pv[data-state='mid']",
    ".brumas-bar--pv[data-state='low']",
    ".brumas-bar--pv[data-state='empty']",
    ".brumas-attr--crest",
    ".brumas-bar--pb",
    ".brumas-res--counter",
    ".brumas-canvas-deck",
    ".brumas-grimorio-fullscreen",
    ".brumas-category-title",
    ".brumas-skill-group",
    ".brumas-coin-3d",
    ".brumas-coin-pip",
    ".brumas-card-inner",
    ".brumas-card-back",
    ".brumas-card-chat",
    ".brumas-card-deck-card",
    ".brumas-card-deck-face",
    ".brumas-codex-dice-gif",
    "@keyframes brumas-coin-flip",
    "@keyframes brumas-card-flip-in",
    "@keyframes brumas-bar-warning",
    "steps(20, jump-none)"
  ]) {
    assert.ok(css.includes(selector), `missing style ${selector}`);
  }
  assert.match(css, /url\(["']\.\.\/assets\/coins\/chaos-coin-sheet\.png["']\)/);
  assert.match(css, /url\(["']\.\.\/assets\/coins\/inspiration-coin-sheet\.png["']\)/);

  // Card talent accents and category titles meet AA on the dark card surface.
  for (const [label, color] of [
    ["combat accent", "#ff6f85"],
    ["movement accent", "#63d8d0"],
    ["survival accent", "#8be28b"],
    ["social accent", "#ffcf5c"],
    ["occult accent", "#d18bff"]
  ]) {
    const ratio = contrast(color, "#15111f");
    assert.ok(ratio >= 4.5, `${label}: ${ratio.toFixed(2)}:1 < 4.5:1`);
  }

  // Blender output: 20-frame horizontal sprite sheets (20 x 192px wide, 192px tall).
  for (const name of ["chaos-coin-sheet.png", "inspiration-coin-sheet.png"]) {
    const file = join(ROOT, "assets", "coins", name);
    assert.ok(existsSync(file), `missing ${name}`);
    const png = readFileSync(file);
    assert.equal(png.toString("ascii", 1, 4), "PNG");
    assert.equal(png.readUInt32BE(16), 192 * 20, `${name} width`);
    assert.equal(png.readUInt32BE(20), 192, `${name} height`);
  }
  assert.ok(existsSync(join(ROOT, "assets", "coins", "brumas-destiny-coins.blend")), "Blender source file");
  assert.ok(existsSync(join(ROOT, "tools", "blender-destiny-coins.py")), "Blender generator script");

  // Horizontal, unboxed sheet layout, vertical 9:16 portrait and expanded detail modal.
  for (const marker of [
    ".brumas-sheet--horizontal",
    ".brumas-portrait-frame--tall",
    "aspect-ratio: 9 / 16",
    ".brumas-detail-dialog",
    ".brumas-detail-section",
    ".brumas-detail-description",
    ".brumas-portrait-dialog"
  ]) {
    assert.ok(css.includes(marker), `missing style ${marker}`);
  }
  assert.match(css, /\.brumas \.brumas-sheet--horizontal \.brumas-panel\s*\{[^}]*border:\s*none;/);
});
