// Bug logger, CARDINAL secret redaction, stack pipeline parsing and XSS-safe Journal HTML tests.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (file) => readFileSync(join(ROOT, file), 'utf8');

import {
    MAX_BUG_ENTRIES,
    appendBugEntry,
    createBugEntry,
    formatBugReportHtml,
    parseErrorPipeline,
    sanitizeBugText,
} from '../module/rules/index.mjs';

test('CARDINAL sanitization redacts tokens, passwords and local OS usernames', () => {
    const raw =
        'Error at C:\\Users\\monge\\secret.js with Bearer eyJhbGciOiJIUzI1NiJ9.abc and api_key=sk-123456&password=hunter2';
    const clean = sanitizeBugText(raw);
    assert.doesNotMatch(clean, /monge|eyJhbGciOiJIUzI1NiJ9|sk-123456|hunter2/);
    assert.match(clean, /C:\\Users\\\[REDACTED\]/);
    assert.match(clean, /Bearer \[REDACTED\]/);
    assert.match(clean, /api_key=\[REDACTED\]/);
    assert.match(clean, /password=\[REDACTED\]/);
});

test('parseErrorPipeline extracts ordered frames from JS stack traces', () => {
    const stack = [
        'TypeError: Cannot read properties of undefined',
        '    at BrumasActor.rollConflict (systems/brumas-rpg/module/documents/actor.mjs:412:19)',
        '    at BrumasActorSheet.#onRollTalent (systems/brumas-rpg/module/sheets/actor-sheet.mjs:680:11)',
    ].join('\n');
    const frames = parseErrorPipeline(stack);
    assert.equal(frames.length, 2);
    assert.equal(frames[0].step, 1);
    assert.equal(frames[0].fn, 'BrumasActor.rollConflict');
    assert.match(frames[0].location, /actor\.mjs:412:19/);
    assert.equal(frames[1].step, 2);
});

test('appendBugEntry enforces bounded ring buffer cap (MAX_BUG_ENTRIES)', () => {
    let list = [];
    for (let i = 0; i < MAX_BUG_ENTRIES + 25; i += 1) {
        list = appendBugEntry(list, createBugEntry({ message: `err-${i}` }));
    }
    assert.equal(list.length, MAX_BUG_ENTRIES);
    assert.equal(list[0].message, 'err-25');
    assert.equal(list[list.length - 1].message, `err-${MAX_BUG_ENTRIES + 24}`);
});

test('formatBugReportHtml escapes XSS payloads and includes date, time and error pipeline', () => {
    const entry = createBugEntry({
        source: 'window.error',
        severity: 'critical',
        message: '<img src=x onerror=alert(1)>',
        stack: 'Error: boom\n    at trigger (module/brumas.mjs:10:5)',
        when: new Date('2026-12-25T23:55:00'),
    });
    const html = formatBugReportHtml([entry], {
        exportedAt: new Date('2026-12-25T23:55:00'),
        foundryVersion: '14.371',
        systemVersion: '0.0.2',
        world: 'qa-brumas-rpg',
        note: '<script>evil()</script>',
    });
    assert.doesNotMatch(html, /<img\s|<script>/);
    assert.match(html, /&lt;img src=x onerror=alert\(1\)&gt;/);
    assert.match(html, /&lt;script&gt;evil\(\)&lt;\/script&gt;/);
    assert.match(html, /2026-12-25/);
    assert.match(html, /Pipeline de erro/);
    assert.match(html, /module\/brumas\.mjs:10:5/);
});

test('auto-flush wiring: debounced background flush to GM-only Journal and ready hook', () => {
    const monitor = read('module/fx/bug-monitor.mjs');
    const entry = read('module/brumas.mjs');
    assert.match(monitor, /AUTO_FLUSH_DELAY_MS/);
    assert.match(monitor, /scheduleAutoFlush\(\)/);
    assert.match(monitor, /ownership:\s*\{\s*default:\s*CONST\.DOCUMENT_OWNERSHIP_LEVELS\.NONE,?\s*\}/);
    assert.match(entry, /bugs\.installBugMonitor\(\)/);
    assert.match(entry, /bugs\.flushPendingBugsOnReady\(\)/);
});
