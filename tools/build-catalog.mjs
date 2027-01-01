#!/usr/bin/env node

/**
 * Gera os catálogos do sistema e as fontes dos compêndios a partir de docs/SISTEMA (markdowns oficiais
 * do operador): Lista de Conhecimentos, Lista de Vantagens, LISTA DE DESVANTAGEM, Ofício ou Classe
 * e a tabela de Talentos de "Criando Personagem de Jogador".
 *
 * Saídas (todas versionáveis):
 *   module/catalog/*.mjs        catálogos usados pelos testes e pelo tempo de execução
 *   packs/_source/<pack>/*.json fontes JSON revisáveis dos compêndios declarados em system.json
 *
 * Uso: node tools/build-catalog.mjs        (gera tudo)
 *      node tools/build-catalog.mjs --check (não escreve; falha se algo divergir)
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
    buildArmorItem,
    buildKnowledgeItem,
    buildPeculiarityItem,
    buildPowerItem,
    buildShieldItem,
    buildTalentItem,
    buildWeaponItem,
} from '../module/catalog/build.mjs';
export { escapeHtml, textToHtml } from '../module/catalog/build.mjs';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SOURCE = join(ROOT, 'docs', 'SISTEMA');
const CATALOG_DIR = join(ROOT, 'module', 'catalog');
const SOURCE_PACKS = join(ROOT, 'packs', '_source');
export const TALENT_KEYS = ['combat', 'movement', 'survival', 'social', 'occult'];
const TALENT_BY_NAME = {
    combate: 'combat',
    movimento: 'movement',
    sobrevivencia: 'survival',
    social: 'social',
    oculto: 'occult',
};
const ATTRIBUTE_BY_SECTION = {
    corpo: 'cor',
    mente: 'md',
    espirito: 'esp',
    muscle: 'cor',
};
const KNOWLEDGE_RANK = {
    iniciante: 1,
    praticante: 2,
    experiente: 3,
    especialista: 4,
    mestre: 5,
};
const SKILL_BY_NAME = {
    'armas (duas maos)': 'weaponTwoHanded',
    'armas (uma mao)': 'weaponOneHanded',
    'mira e precisao': 'aimPrecision',
    luta: 'fight',
    conjuracao: 'conjuration',
};
/* -------------------------------------------- */
/*  Text helpers                                */
/* -------------------------------------------- */
export function readSource(file) {
    return readFileSync(join(SOURCE, file), 'utf8').replace(/\r\n/g, '\n');
}

function stripMd(text) {
    return String(text ?? '')
        .replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, '$2')
        .replace(/\[\[([^\]]+)\]\]/g, '$1')
        .replace(/\*\*(.+?)\*\*/g, '$1')
        .replace(/==(.+?)==/g, '$1')
        .replace(/`([^`]+)`/g, '$1')
        .replace(/(\*|_)([^*_]+)\1/g, '$2')
        .trim();
}

function normalize(text) {
    return stripMd(text)
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase();
}

function cleanLines(lines) {
    return lines
        .map((line) => stripMd(line.replace(/^>\s?/, '')))
        .join('\n')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
}
/* -------------------------------------------- */
/*  Callout parser                              */
/* -------------------------------------------- */
/**
 * Walk a markdown file collecting callout blocks with the current H2/H3 section context.
 * @param {string} file
 * @returns {Array<{type: string, title: string, lines: string[], h2: string, h3: string}>}
 */
export function parseCallouts(file) {
    const lines = readSource(file).split('\n');
    const callouts = [];
    let h2 = '';
    let h3 = '';
    for (let index = 0; index < lines.length; index++) {
        const line = lines[index];
        const heading2 = line.match(/^##\s+(.*)$/);
        if (heading2) {
            h2 = stripMd(heading2[1]);
            h3 = '';
            continue;
        }
        const heading3 = line.match(/^###\s+(.*)$/);
        if (heading3) {
            h3 = stripMd(heading3[1]);
            continue;
        }
        const opening = line.match(/^>\s*\[!(\w+)\]([+-]?)\s*(.*)$/);
        if (!opening) continue;
        const body = [];
        let cursor = index + 1;
        for (; cursor < lines.length; cursor++) {
            const next = lines[cursor];
            if (!/^>/.test(next)) break;
            body.push(next.replace(/^>\s?/, ''));
        }
        callouts.push({
            type: opening[1],
            title: stripMd(opening[3]),
            lines: body,
            h2,
            h3,
        });
        index = cursor - 1;
    }
    return callouts;
}
/* -------------------------------------------- */
/*  Catalog parsers                             */
/* -------------------------------------------- */
export function parseKnowledge() {
    return parseCallouts('Lista de Conhecimentos.md')
        .filter((callout) => ['corpo', 'mente', 'espirito'].includes(callout.type))
        .map((callout) => {
            let nt = 0;
            let nf = 0;
            let ns = 0;
            const descriptionLines = [];
            for (const line of callout.lines) {
                const world = line.match(/`NT\s+(\d+)\s*\|\s*NF\s+(\d+)\s*\|\s*NS\s+(\d+)`(.*)$/);
                if (world) {
                    nt = Number(world[1]);
                    nf = Number(world[2]);
                    ns = Number(world[3]);
                    continue;
                }
                descriptionLines.push(line);
            }
            const highFantasy = callout.lines.some((line) => /Alta Fantasia/i.test(line));
            return {
                name: callout.title,
                attribute: ATTRIBUTE_BY_SECTION[callout.type],
                nt,
                nf,
                ns,
                highFantasy,
                description: cleanLines(descriptionLines),
            };
        })
        .filter((entry) => entry.name && entry.description);
}

function parsePeculiarityFile(file, kind) {
    const entries = [];
    for (const callout of parseCallouts(file)) {
        const attribute = ATTRIBUTE_BY_SECTION[callout.type];
        if (!attribute) continue;
        let cost = 0;
        const descriptionLines = [];
        for (const line of callout.lines) {
            const costMatch = line.match(/\*\*Custo:\*\*\s*==\s*(\d+)\s*PP\s*==/);
            if (costMatch) {
                cost = Number(costMatch[1]);
                continue;
            }
            descriptionLines.push(line);
        }
        const description = cleanLines(descriptionLines);
        if (!callout.title || !description) continue;
        entries.push({
            name: callout.title,
            attribute,
            cost,
            description,
            kind,
        });
    }
    return entries;
}
export const parseAdvantages = () => parsePeculiarityFile('Lista de Vantagens.md', 'advantage');
export const parseDisadvantages = () =>
    parsePeculiarityFile('LISTA DE DESVANTAGEM.md', 'disadvantage');

function parseTalentUsage(value) {
    const clean = stripMd(value);
    const match = clean.match(/^(.+?)\s*\\\s*(.+?)\s*(?:\((`?\w+`?|[A-Za-z]+)\))?\s*\.?$/);
    if (!match)
        return {
            talent: null,
            skill: clean,
            attribute: null,
        };
    const talent = TALENT_BY_NAME[normalize(match[1])] ?? null;
    const skill = match[2].replace(/`/g, '').trim();
    const attribute = (match[3] ?? '').replace(/`/g, '').toLowerCase() || null;
    return {
        talent,
        skill,
        attribute,
    };
}

function parseKnowledgeRequirement(value) {
    const clean = stripMd(value).replace(/\.$/, '').trim();
    const match = clean.match(/^(.*?)\s*\((?:N[ií]vel\s+)?([^()]+)\)$/i);
    if (!match)
        return {
            knowledgeRequired: clean,
            knowledgeLevel: 0,
        };
    const level = KNOWLEDGE_RANK[normalize(match[2])] ?? 0;
    return {
        knowledgeRequired: match[1].trim(),
        knowledgeLevel: level,
    };
}
export function parseEquipment() {
    const weapons = [];
    const armors = [];
    const shields = [];
    const powers = [];
    for (const callout of parseCallouts('Ofício ou Classe.md')) {
        const attribute = ATTRIBUTE_BY_SECTION[callout.type];
        if (!attribute) continue;
        const fields = {};
        const flavor = [];
        for (const raw of callout.lines) {
            const field = raw.match(/^\*\s+\*\*(.+?):\*\*\s*(.*)$/);
            if (field) {
                fields[stripMd(field[1])] = stripMd(field[2]).replace(/\.$/, '').trim();
            } else if (raw.trim()) {
                flavor.push(raw);
            }
        }
        const name = callout.title;
        if (!name) continue;
        const description = cleanLines(flavor);
        const section = callout.h3;
        if (/Armaduras/i.test(section)) {
            const ad = (fields['A/D'] ?? '').match(/(\d+)\s*\/\s*(\d+)/);
            armors.push({
                name,
                attribute: 'cor',
                absorption: ad ? Number(ad[1]) : 0,
                durability: ad ? Number(ad[2]) : 0,
                requirement: fields['Requisito'] ?? '',
                description: fields['Descrição'] ?? description,
            });
        } else if (/Escudo/i.test(section)) {
            const block = fields['Combate/Bloqueio'] ?? '';
            const bonus = block.match(/^\+(\d+)/);
            shields.push({
                name,
                attribute: 'cor',
                blockBonus: bonus ? Number(bonus[1]) : 0,
                effect: block,
                requirement: fields['Requisito'] ?? '',
                description: fields['Descrição'] ?? description,
            });
        } else if (attribute === 'esp' || /Conjura/i.test(section)) {
            const usage = parseTalentUsage(fields['Talento/Perícia'] ?? '');
            const knowledge = parseKnowledgeRequirement(
                fields['Conhecimento'] ?? 'Manipulação de Magia'
            );
            powers.push({
                name,
                attribute: 'esp',
                damage: fields['Dano'] ?? '',
                talent: usage.talent ?? 'occult',
                skill: usage.skill,
                skillKey: SKILL_BY_NAME[normalize(usage.skill)] ?? '',
                knowledgeRequired: knowledge.knowledgeRequired,
                knowledgeLevel: knowledge.knowledgeLevel,
                resist: fields['Resistir'] ?? '',
                observation: fields['Observação'] ?? '',
                description,
            });
        } else {
            const usage = parseTalentUsage(fields['Talento/Perícia'] ?? '');
            const knowledge = parseKnowledgeRequirement(
                fields['Conhecimento'] ?? fields['Conhecimento recomendado'] ?? ''
            );
            const parry = (fields['Bloquear/Aparar'] ?? '').match(/^\+(\d+)/);
            weapons.push({
                name,
                attribute: usage.attribute ?? attribute,
                damage: fields['Dano'] ?? '',
                talent: usage.talent ?? 'combat',
                skill: usage.skill,
                skillKey: SKILL_BY_NAME[normalize(usage.skill)] ?? '',
                knowledgeRequired: knowledge.knowledgeRequired,
                knowledgeLevel: knowledge.knowledgeLevel,
                parryDifficulty: parry ? Number(parry[1]) : 0,
                observation: fields['Observação'] ?? '',
                description,
            });
        }
    }
    return {
        weapons,
        armors,
        shields,
        powers,
    };
}
/** Talent table from "Criando Personagem de Jogador" (### Talentos disponíveis). */
export function parseTalents() {
    const text = readSource('Criando Personagem de Jogador.md');
    const start = text.indexOf('### Talentos disponíveis');
    const end = text.indexOf('## 6. Entenda as Perícias');
    const block = text.slice(start, end);
    const talents = [];
    for (const line of block.split('\n')) {
        const cells = line
            .split('|')
            .slice(1, -1)
            .map((cell) => stripMd(cell.trim()));
        if (cells.length !== 2 || !cells[0] || cells[0] === 'Talento' || /^-+$/.test(cells[0]))
            continue;
        const key = TALENT_BY_NAME[normalize(cells[0])];
        if (key)
            talents.push({
                key,
                name: cells[0],
                description: cells[1],
            });
    }
    return TALENT_KEYS.map((key) => talents.find((talent) => talent.key === key)).filter(Boolean);
}
export function parseCatalogs() {
    const { weapons, armors, shields, powers } = parseEquipment();
    return {
        talents: parseTalents(),
        knowledge: parseKnowledge(),
        advantages: parseAdvantages(),
        disadvantages: parseDisadvantages(),
        weapons,
        armors,
        shields,
        powers,
    };
}
/* -------------------------------------------- */
/*  Module catalog writers                      */
/* -------------------------------------------- */
const freezeNote =
    '// Generated from docs/SISTEMA by tools/build-catalog.mjs. Do not edit by hand.\n';
const js = (value) => JSON.stringify(value, null, 2);

function writeIfChanged(file, content, changed, options) {
    const current = existsSync(file) ? readFileSync(file, 'utf8') : null;
    if (current === content) return;
    changed.push(file);
    if (!options.check) {
        mkdirSync(dirname(file), {
            recursive: true,
        });
        writeFileSync(file, content, 'utf8');
    }
}
/* -------------------------------------------- */
/*  Compendium source writers                   */
/* -------------------------------------------- */
const BASE62 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';

function stableId(seed) {
    const digest = createHash('sha256').update(seed).digest();
    let id = '';
    for (let index = 0; index < 16; index++) id += BASE62[digest[index] % BASE62.length];
    return id;
}

function slugify(text) {
    return (
        String(text ?? '')
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-+|-+$/g, '')
            .slice(0, 56) || 'item'
    );
}
const STATS_TIME = Date.UTC(2026, 11, 20);
const statsBlock = () => ({
    compendiumSource: null,
    coreVersion: '14.367',
    createdTime: STATS_TIME,
    duplicateSource: null,
    exportSource: null,
    lastModifiedBy: null,
    modifiedTime: STATS_TIME,
    systemId: 'brumas-rpg',
    systemVersion: '0.0.1',
});
/** Attribute-group folders that mirror the system lists (Corpo, Mente, Espírito). */
const ATTRIBUTE_FOLDERS = [
    ['cor', 'Corpo', '#a83246'],
    ['md', 'Mente', '#445ec4'],
    ['esp', 'Espírito', '#7a35c9'],
];

function folderSource(pack, [key, name, color], index) {
    const id = stableId(`${pack}:folder:${key}`);
    return {
        name,
        type: 'Item',
        sorting: 'a',
        sort: (index + 1) * 10000,
        color,
        _id: id,
        description: '',
        folder: null,
        flags: {},
        _stats: statsBlock(),
        _key: `!folders!${id}`,
    };
}

function itemSource(pack, built, folder = null) {
    const id = stableId(`${pack}:${built.name}`);
    return {
        name: built.name,
        type: built.type,
        img: built.img,
        system: built.system,
        effects: [],
        folder,
        sort: 0,
        ownership: {
            default: 0,
        },
        flags: {},
        _stats: statsBlock(),
        _id: id,
        _key: `!items!${id}`,
    };
}
export const PACKS = [
    'talentos',
    'conhecimentos',
    'vantagens',
    'desvantagens',
    'armas',
    'armaduras',
    'escudos',
    'poderes',
];
/** Macro compendium (static authored sources in packs/_source/macros, compiled like the Item packs). */
export const MACRO_PACK = 'macros';
/**
 * Build the JSON sources of each compendium pack from the parsed catalogs.
 * Uses the same pure builders as the creation macros (module/catalog/build.mjs).
 * @returns {Record<string, object[]>}
 */
export function buildPackSources(catalogs) {
    const packs = Object.fromEntries(PACKS.map((pack) => [pack, []]));
    /** Add attribute folders (Corpo / Mente / Espírito) plus items placed inside them. */
    const grouped = (pack, entries, getAttribute, build) => {
        const used = ATTRIBUTE_FOLDERS.filter(([key]) =>
            entries.some((entry) => getAttribute(entry) === key)
        );
        const folders = new Map(
            used.map((def, index) => {
                const folder = folderSource(pack, def, index);
                packs[pack].push(folder);
                return [def[0], folder._id];
            })
        );
        for (const entry of entries) {
            packs[pack].push(
                itemSource(pack, build(entry), folders.get(getAttribute(entry)) ?? null)
            );
        }
    };
    grouped(
        'talentos',
        catalogs.talents,
        () => null,
        (talent) => buildTalentItem(talent)
    );
    grouped(
        'conhecimentos',
        catalogs.knowledge,
        (entry) => entry.attribute,
        (entry) => buildKnowledgeItem(entry)
    );
    grouped(
        'vantagens',
        catalogs.advantages,
        (entry) => entry.attribute,
        (entry) => buildPeculiarityItem(entry)
    );
    grouped(
        'desvantagens',
        catalogs.disadvantages,
        (entry) => entry.attribute,
        (entry) => buildPeculiarityItem(entry)
    );
    grouped(
        'armas',
        catalogs.weapons,
        (entry) => entry.attribute,
        (entry) => buildWeaponItem(entry)
    );
    grouped(
        'armaduras',
        catalogs.armors,
        () => null,
        (armor) => buildArmorItem(armor)
    );
    grouped(
        'escudos',
        catalogs.shields,
        () => null,
        (shield) => buildShieldItem(shield)
    );
    grouped(
        'poderes',
        catalogs.powers,
        () => null,
        (power) => buildPowerItem(power)
    );
    return packs;
}
/* -------------------------------------------- */
/*  Entry point                                 */
/* -------------------------------------------- */
function main() {
    const options = {
        check: process.argv.includes('--check'),
    };
    const catalogs = parseCatalogs();
    const changed = [];
    writeIfChanged(
        join(CATALOG_DIR, 'talents.mjs'),
        `${freezeNote}export const TALENT_CATALOG = ${js(catalogs.talents)};\n`,
        changed,
        options
    );
    writeIfChanged(
        join(CATALOG_DIR, 'knowledge.mjs'),
        `${freezeNote}export const KNOWLEDGE_CATALOG = ${js(catalogs.knowledge)};\n`,
        changed,
        options
    );
    writeIfChanged(
        join(CATALOG_DIR, 'advantages.mjs'),
        `${freezeNote}export const ADVANTAGES_CATALOG = ${js(catalogs.advantages)};\n`,
        changed,
        options
    );
    writeIfChanged(
        join(CATALOG_DIR, 'disadvantages.mjs'),
        `${freezeNote}export const DISADVANTAGES_CATALOG = ${js(catalogs.disadvantages)};\n`,
        changed,
        options
    );
    writeIfChanged(
        join(CATALOG_DIR, 'equipment.mjs'),
        `${freezeNote}export const WEAPONS_CATALOG = ${js(catalogs.weapons)};\n` +
            `export const ARMORS_CATALOG = ${js(catalogs.armors)};\n` +
            `export const SHIELDS_CATALOG = ${js(catalogs.shields)};\n` +
            `export const POWERS_CATALOG = ${js(catalogs.powers)};\n`,
        changed,
        options
    );
    const packs = buildPackSources(catalogs);
    for (const pack of PACKS) {
        const dir = join(SOURCE_PACKS, pack);
        const expected = new Map(
            packs[pack].map((doc) => [
                `${doc._key.startsWith('!folders!') ? '_folder-' : ''}${slugify(doc.name)}_${doc._id}.json`,
                `${JSON.stringify(doc, null, 2)}\n`,
            ])
        );
        if (!options.check && existsSync(dir)) {
            for (const file of readdirSync(dir)) {
                if (!expected.has(file)) {
                    rmSync(join(dir, file));
                    changed.push(join(dir, file));
                }
            }
        }
        for (const [file, content] of expected)
            writeIfChanged(join(dir, file), content, changed, options);
    }
    const summary = [
        `talents ${catalogs.talents.length}`,
        `knowledge ${catalogs.knowledge.length}`,
        `advantages ${catalogs.advantages.length}`,
        `disadvantages ${catalogs.disadvantages.length}`,
        `weapons ${catalogs.weapons.length}`,
        `armors ${catalogs.armors.length}`,
        `shields ${catalogs.shields.length}`,
        `powers ${catalogs.powers.length}`,
    ].join(', ');
    if (options.check && changed.length) {
        console.error(
            `catalog: OUT OF DATE (${changed.length} file(s)) - run node tools/build-catalog.mjs`
        );
        process.exit(1);
    }
    console.log(
        `catalog: OK (${summary})${changed.length ? ` - ${changed.length} file(s) written` : ' - up to date'}`
    );
}
if (process.argv[1] && join(process.argv[1]) === fileURLToPath(import.meta.url)) {
    main();
}
