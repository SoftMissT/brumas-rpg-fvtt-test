#!/usr/bin/env node

/**
 * Static validation of the Brumas RPG system (no Foundry runtime, no dependencies).
 *
 * Checks:
 *  1. Every JSON file parses (and has no BOM).
 *  2. The manifest has the fixed id/compatibility/documentTypes, no template.json exists,
 *     and every path it lists exists.
 *  3. All languages have the same set of i18n keys and no empty values.
 *  4. Every i18n key used in templates, in module/ string literals, in CONFIG.BRUMAS labels
 *     and in TYPES.<Document>.<type> exists in every language.
 *  5. Every template path referenced from module/ exists.
 *  6. `node --check` passes on every .mjs file.
 *
 * Usage: node tools/validate.mjs
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, extname, join, relative, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SYSTEM_ID = 'brumas-rpg';
/** Directories that are not part of the system (tooling, VCS, indexes). */
const SKIP_DIRS = new Set(['.git', '.gitnexus', '.claude', 'node_modules']);
/** Root files that are not part of the system (rules export kept out of the repo). */
const SKIP_ROOT_FILES = new Set(['regras.json']);
const EXPECTED_COMPATIBILITY = {
    minimum: '14',
    verified: '14.371',
    maximum: '14.999',
};
const EXPECTED_TYPES = {
    Actor: ['character', 'npc'],
    Item: ['talent', 'knowledge', 'peculiarity', 'equipment', 'power'],
};
const KEY_PATTERN = '(?:BRUMAS|TYPES)\\.[A-Za-z0-9_.]*[A-Za-z0-9_]';
const errors = [];
const fail = (message) => errors.push(message);
const rel = (file) => relative(ROOT, file).split(sep).join('/');
/** Recursively list files, skipping non-system folders. */
function walk(dir) {
    const files = [];
    for (const entry of readdirSync(dir, {
        withFileTypes: true,
    })) {
        const full = join(dir, entry.name);
        if (entry.isDirectory()) {
            if (!SKIP_DIRS.has(entry.name)) files.push(...walk(full));
        } else if (!(dir === ROOT && SKIP_ROOT_FILES.has(entry.name))) {
            files.push(full);
        }
    }
    return files;
}
/** Flatten a nested lang object into dotted keys. */
function flatten(node, prefix = '', out = new Map()) {
    for (const [key, value] of Object.entries(node)) {
        const path = prefix ? `${prefix}.${key}` : key;
        if (value !== null && typeof value === 'object' && !Array.isArray(value))
            flatten(value, path, out);
        else out.set(path, value);
    }
    return out;
}
/** Collect every string value starting with "BRUMAS." from a nested config object. */
function configKeys(node, out = new Set()) {
    if (typeof node === 'string') {
        if (node.startsWith('BRUMAS.')) out.add(node);
    } else if (node && typeof node === 'object') {
        for (const value of Object.values(node)) configKeys(value, out);
    }
    return out;
}
const files = walk(ROOT);
const byExt = (ext) => files.filter((file) => extname(file) === ext);
// 1. JSON parses -------------------------------------------------------------------------------
const json = new Map();
for (const file of byExt('.json')) {
    const text = readFileSync(file, 'utf8');
    if (text.charCodeAt(0) === 0xfeff) fail(`${rel(file)}: has a UTF-8 BOM`);
    try {
        json.set(rel(file), JSON.parse(text.replace(/^\uFEFF/, '')));
    } catch (err) {
        fail(`${rel(file)}: invalid JSON (${err.message})`);
    }
}
// 2. Manifest ----------------------------------------------------------------------------------
const manifest = json.get('system.json');
if (!manifest) {
    fail('system.json: missing or invalid');
} else {
    if (manifest.id !== SYSTEM_ID) fail(`system.json: id must be "${SYSTEM_ID}"`);
    for (const [field, value] of Object.entries(EXPECTED_COMPATIBILITY)) {
        if (manifest.compatibility?.[field] !== value)
            fail(`system.json: compatibility.${field} must be "${value}"`);
    }
    for (const [documentName, types] of Object.entries(EXPECTED_TYPES)) {
        const declared = Object.keys(manifest.documentTypes?.[documentName] ?? {}).sort();
        if (JSON.stringify(declared) !== JSON.stringify([...types].sort())) {
            fail(
                `system.json: documentTypes.${documentName} must be exactly [${types.join(', ')}], got [${declared.join(', ')}]`
            );
        }
    }
    if (existsSync(join(ROOT, 'template.json')))
        fail('template.json must not exist (types live in system.json documentTypes)');
    const manifestPaths = [
        ...(manifest.esmodules ?? []),
        ...(manifest.scripts ?? []),
        ...(manifest.styles ?? []).map((style) => (typeof style === 'string' ? style : style?.src)),
        ...(manifest.languages ?? []).map((language) => language.path),
        ...(manifest.packs ?? []).map((pack) => pack.path),
    ];
    for (const path of manifestPaths) {
        if (!path || !existsSync(join(ROOT, path)))
            fail(`system.json: listed path does not exist: ${path}`);
    }
}
// 3. Language parity ---------------------------------------------------------------------------
const languages = (manifest?.languages ?? [])
    .filter((language) => json.has(language.path))
    .map((language) => ({
        lang: language.lang,
        path: language.path,
        keys: flatten(json.get(language.path)),
    }));
if (languages.length < 2) fail('expected at least two languages (en and pt-BR) in system.json');
for (const { path, keys } of languages) {
    for (const [key, value] of keys) {
        if (typeof value !== 'string' || value.trim() === '')
            fail(`${path}: empty or non-string value for ${key}`);
    }
}
for (let i = 1; i < languages.length; i++) {
    const [a, b] = [languages[0], languages[i]];
    for (const key of a.keys.keys())
        if (!b.keys.has(key)) fail(`${b.path}: missing key ${key} (present in ${a.path})`);
    for (const key of b.keys.keys())
        if (!a.keys.has(key)) fail(`${a.path}: missing key ${key} (present in ${b.path})`);
}
// 4. Keys used must exist in every language ---------------------------------------------------
const usedKeys = new Map(); // key -> first place it was seen
const use = (key, where) => {
    if (!usedKeys.has(key)) usedKeys.set(key, where);
};
for (const file of byExt('.hbs')) {
    for (const match of readFileSync(file, 'utf8').matchAll(new RegExp(KEY_PATTERN, 'g')))
        use(match[0], rel(file));
}
const moduleFiles = byExt('.mjs').filter(
    (file) => rel(file).startsWith('module/') || rel(file).startsWith('scripts/acervo/')
);
const literal = new RegExp(`["'\`](${KEY_PATTERN})["'\`]`, 'g');
for (const file of moduleFiles) {
    for (const match of readFileSync(file, 'utf8').matchAll(literal)) use(match[1], rel(file));
}
try {
    const { BRUMAS } = await import(pathToFileURL(join(ROOT, 'module', 'config.mjs')).href);
    for (const key of configKeys(BRUMAS)) use(key, 'module/config.mjs (CONFIG.BRUMAS)');
} catch (err) {
    fail(`module/config.mjs: cannot be imported without Foundry (${err.message})`);
}
for (const [documentName, types] of Object.entries(manifest?.documentTypes ?? {})) {
    for (const type of Object.keys(types))
        use(`TYPES.${documentName}.${type}`, 'system.json documentTypes');
}
for (const [key, where] of usedKeys) {
    for (const { path, keys } of languages) {
        if (!keys.has(key)) fail(`${path}: missing key ${key} (used in ${where})`);
    }
}
// 5. Template paths referenced from module/ exist ---------------------------------------------
const templateRef = new RegExp(`systems/${SYSTEM_ID}/(templates/[^"'\`\\s]+?\\.hbs)`, 'g');
for (const file of moduleFiles) {
    for (const match of readFileSync(file, 'utf8').matchAll(templateRef)) {
        if (!existsSync(join(ROOT, match[1])))
            fail(`${rel(file)}: referenced template does not exist: ${match[1]}`);
    }
}
// 6. node --check ------------------------------------------------------------------------------
const mjsFiles = byExt('.mjs');
for (const file of mjsFiles) {
    const result = spawnSync(process.execPath, ['--check', file], {
        encoding: 'utf8',
    });
    if (result.status !== 0)
        fail(`${rel(file)}: node --check failed\n${(result.stderr || result.stdout).trim()}`);
}
// Report ---------------------------------------------------------------------------------------
const summary = [
    `${json.size} JSON files`,
    `${languages.length} languages x ${languages[0]?.keys.size ?? 0} keys`,
    `${usedKeys.size} i18n keys referenced`,
    `${byExt('.hbs').length} templates`,
    `${mjsFiles.length} .mjs files checked`,
].join(', ');
if (errors.length) {
    console.error(`validate: FAILED (${errors.length} problem${errors.length === 1 ? '' : 's'})`);
    for (const error of errors) console.error(`  - ${error}`);
    process.exit(1);
}
console.log(`validate: OK (${summary})`);
