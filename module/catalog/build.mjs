/**
 * Pure Item data builders from the generated catalogs (no Foundry globals).
 * Shared by the compendium pack generator (tools/build-catalog.mjs) and the creation macros
 * (module/macros.mjs) so a catalog Item is identical whether dragged or macro-created.
 */
export const ICON_ROOT = 'systems/brumas-rpg/assets/icons';
export function escapeHtml(text) {
    return String(text ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}
/** Plain text (paragraphs and "- " bullets) to safe HTML for the Item description field. */
export function textToHtml(text) {
    const blocks = String(text ?? '')
        .trim()
        .split(/\n\s*\n/);
    const html = [];
    for (const block of blocks) {
        const lines = block
            .split('\n')
            .map((line) => line.trim())
            .filter(Boolean);
        if (!lines.length) continue;
        if (lines.every((line) => line.startsWith('- '))) {
            html.push(
                `<ul>${lines.map((line) => `<li>${escapeHtml(line.slice(2))}</li>`).join('')}</ul>`
            );
        } else {
            html.push(`<p>${escapeHtml(lines.join(' '))}</p>`);
        }
    }
    return html.join('\n');
}
/** @param {{key: string, name: string, description: string}} talent @param {{level?: number}} [options] */
export function buildTalentItem(talent, { level = 1 } = {}) {
    return {
        type: 'talent',
        name: talent.name,
        img: `${ICON_ROOT}/icon_talent_${talent.key}.webp`,
        system: {
            key: talent.key,
            level,
            description: textToHtml(talent.description),
        },
    };
}
/** @param {object} entry Lista de Conhecimentos entry @param {{level?: number}} [options] */
export function buildKnowledgeItem(entry, { level = 1 } = {}) {
    return {
        type: 'knowledge',
        name: entry.name,
        img: `${ICON_ROOT}/icon_macro_knowledge.webp`,
        system: {
            level,
            attribute: entry.attribute,
            nt: entry.nt,
            nf: entry.nf,
            ns: entry.ns,
            highFantasy: Boolean(entry.highFantasy),
            description: textToHtml(entry.description),
        },
    };
}
/** @param {object} entry Lista de Vantagens / LISTA DE DESVANTAGEM entry */
export function buildPeculiarityItem(entry) {
    return {
        type: 'peculiarity',
        name: entry.name,
        img: `${ICON_ROOT}/icon_macro_peculiarity.webp`,
        system: {
            kind: entry.kind,
            attribute: entry.attribute,
            cost: entry.cost,
            description: textToHtml(entry.description),
        },
    };
}
/** @param {object} weapon Ofício ou Classe weapon entry */
export function buildWeaponItem(weapon) {
    return {
        type: 'equipment',
        name: weapon.name,
        img: `${ICON_ROOT}/icon_weapon.webp`,
        system: {
            category: 'weapon',
            talent: weapon.talent,
            skill: weapon.skill,
            knowledgeRequired: weapon.knowledgeRequired,
            knowledgeLevel: weapon.knowledgeLevel,
            damageDice: weapon.damage,
            fullDamage: 0,
            partialDamage: 0,
            parryDifficulty: weapon.parryDifficulty,
            absorption: 0,
            durability: 0,
            maxDurability: 0,
            blockBonus: 0,
            dnReducer: 0,
            quantity: 1,
            equipped: false,
            requirement: '',
            effect: weapon.observation,
            description: textToHtml(weapon.description),
        },
    };
}
/** @param {object} armor Ofício ou Classe armor entry */
export function buildArmorItem(armor) {
    return {
        type: 'equipment',
        name: armor.name,
        img: `${ICON_ROOT}/icon_armor.webp`,
        system: {
            category: 'armor',
            talent: '',
            skill: '',
            knowledgeRequired: '',
            knowledgeLevel: 0,
            damageDice: '',
            fullDamage: 0,
            partialDamage: 0,
            parryDifficulty: 0,
            absorption: armor.absorption,
            durability: armor.durability,
            maxDurability: armor.durability,
            blockBonus: 0,
            dnReducer: 0,
            quantity: 1,
            equipped: false,
            requirement: armor.requirement,
            effect: '',
            description: textToHtml(armor.description),
        },
    };
}
/** @param {object} shield Ofício ou Classe shield entry */
export function buildShieldItem(shield) {
    return {
        type: 'equipment',
        name: shield.name,
        img: `${ICON_ROOT}/icon_shield.webp`,
        system: {
            category: 'shield',
            talent: '',
            skill: '',
            knowledgeRequired: '',
            knowledgeLevel: 0,
            damageDice: '',
            fullDamage: 0,
            partialDamage: 0,
            parryDifficulty: 0,
            absorption: 0,
            durability: 0,
            maxDurability: 0,
            blockBonus: shield.blockBonus,
            dnReducer: 0,
            quantity: 1,
            equipped: false,
            requirement: shield.requirement,
            effect: shield.effect,
            description: textToHtml(shield.description),
        },
    };
}
/** @param {object} power Ofício ou Classe Conjuração entry */
export function buildPowerItem(power) {
    return {
        type: 'power',
        name: power.name,
        img: `${ICON_ROOT}/icon_macro_power.webp`,
        system: {
            kind: 'magic',
            talent: power.talent,
            skill: power.skill,
            knowledgeRequired: power.knowledgeRequired,
            knowledgeLevel: power.knowledgeLevel,
            damageDice: power.damage,
            fullDamage: 0,
            partialDamage: 0,
            resist: power.resist,
            effect: power.observation,
            description: textToHtml(power.description),
        },
    };
}
