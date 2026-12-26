// DialogV2 faz `result = (await callback()) ?? button.action`: um Cancelar com `callback: () => null`
// devolve a string 'cancel' (truthy). Quem testa só `if (!data)` salva formulário vazio ao cancelar.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (file) => readFileSync(join(ROOT, file), 'utf8');

test('hub: missão, dossiê e NPC só gravam quando o resultado do diálogo é um objeto', () => {
    const src = read('module/sheets/grimorio-hub-sheet.mjs');
    assert.match(src, /function isFormResult\(data\)/);
    const guards = src.match(/if \(!isFormResult\(data\)/g) ?? [];
    assert.ok(guards.length >= 3, `esperava 3 guardas isFormResult, achei ${guards.length}`);
    assert.equal(/if \(!data\) return;\n\s+const (all|lines)/.test(src), false);
});

test('config do recurso do mundo e macros tratam a string "cancel" como cancelamento', () => {
    assert.match(read('module/sheets/world-resource-dialog.mjs'), /if \(!data \|\| typeof data !== 'object'\) return null;/);
    const macros = read('module/macros.mjs');
    assert.match(macros, /return result && typeof result === 'object' \? result : null;/);
    assert.match(macros, /if \(!data \|\| typeof data !== 'object'\) return null;\n\s+const actor/);
});
