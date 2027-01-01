/**
 * Pure 6-step character creation rules for Brumas RPG.
 * Zero Foundry globals: safe for plain Node unit tests and Foundry VTT runtime.
 */
import {
    CREATION_ATTRIBUTE_MAX,
    CREATION_ATTRIBUTE_POINTS,
    deriveResources,
    pcBase,
} from './derived.mjs';
import {
    KNOWLEDGE_LEVEL_MAX,
    KNOWLEDGE_LEVEL_MIN,
    KNOWLEDGE_PC_COST,
} from './knowledge.mjs';
import { peculiarityBalance } from './items.mjs';
import {
    CREATION_TALENT_MAX,
    CREATION_TALENT_POINTS,
    TALENT_KEYS,
    TALENT_LEVEL_MIN,
} from './talents.mjs';
import { assertInteger } from './validate-input.mjs';

export const CREATION_STEPS = Object.freeze([
    'concept',
    'attributes',
    'talents',
    'knowledge',
    'peculiarities',
    'confirm',
]);

export const CREATION_PROGRESS = Object.freeze({
    concept: 0,
    attributes: 20,
    talents: 40,
    knowledge: 60,
    peculiarities: 100,
    confirm: 100,
});

export const PECULIARITY_CREATION_MAX = 6;

export function createInitialCreationDraft({ name = '', img = '', concept = '' } = {}) {
    return {
        name: String(name ?? ''),
        img: String(img ?? ''),
        concept: String(concept ?? ''),
        attributes: { cor: 0, md: 0, esp: 0 },
        talents: Object.fromEntries(TALENT_KEYS.map((key) => [key, TALENT_LEVEL_MIN])),
        knowledge: [],
        advantages: [],
        disadvantages: [],
    };
}

export function validateConceptStep({ name = '' } = {}) {
    const trimmed = String(name ?? '').trim();
    return {
        valid: trimmed.length > 0,
        name: trimmed,
    };
}

export function validateAttributesStep(attributes = {}) {
    const cor = assertInteger(attributes.cor ?? 0, 'cor', { min: 0 });
    const md = assertInteger(attributes.md ?? 0, 'md', { min: 0 });
    const esp = assertInteger(attributes.esp ?? 0, 'esp', { min: 0 });
    const spent = cor + md + esp;
    const withinCap =
        cor <= CREATION_ATTRIBUTE_MAX &&
        md <= CREATION_ATTRIBUTE_MAX &&
        esp <= CREATION_ATTRIBUTE_MAX;
    const derived = deriveResources({ cor, md, esp });
    return {
        valid: withinCap && spent === CREATION_ATTRIBUTE_POINTS,
        spent,
        remaining: CREATION_ATTRIBUTE_POINTS - spent,
        maxPerAttribute: CREATION_ATTRIBUTE_MAX,
        withinCap,
        derived,
    };
}

export function validateTalentsStep(talents = {}) {
    let total = 0;
    let withinBounds = true;
    const normalized = {};
    for (const key of TALENT_KEYS) {
        const val = assertInteger(talents[key] ?? TALENT_LEVEL_MIN, `talents.${key}`, { min: 0 });
        normalized[key] = val;
        total += val;
        if (val < TALENT_LEVEL_MIN || val > CREATION_TALENT_MAX) withinBounds = false;
    }
    return {
        valid: withinBounds && total === CREATION_TALENT_POINTS,
        total,
        freeSpent: total - TALENT_KEYS.length * TALENT_LEVEL_MIN,
        freeTotal: CREATION_TALENT_POINTS - TALENT_KEYS.length * TALENT_LEVEL_MIN,
        remaining: CREATION_TALENT_POINTS - total,
        maxPerTalent: CREATION_TALENT_MAX,
        withinBounds,
        talents: normalized,
    };
}

export function validateKnowledgeStep({ md = 0, selected = [] } = {}) {
    const budget = pcBase(md);
    let spent = 0;
    let withinBounds = true;
    for (const entry of selected) {
        const level = assertInteger(entry?.level ?? KNOWLEDGE_LEVEL_MIN, 'knowledge.level', {
            min: 0,
        });
        if (level < KNOWLEDGE_LEVEL_MIN || level > KNOWLEDGE_LEVEL_MAX) {
            withinBounds = false;
        }
        spent += level * KNOWLEDGE_PC_COST;
    }
    const remaining = budget - spent;
    return {
        valid: withinBounds && remaining >= 0,
        budget,
        spent,
        remaining,
        withinBounds,
    };
}

export function validatePeculiaritiesStep({ advantages = [], disadvantages = [] } = {}) {
    const advCount = advantages.length;
    const disCount = disadvantages.length;
    const balance = peculiarityBalance({
        advantageCosts: advantages.map((entry) => entry?.cost ?? 0),
        disadvantageCosts: disadvantages.map((entry) => entry?.cost ?? 0),
    });
    const withinCount =
        advCount <= PECULIARITY_CREATION_MAX && disCount <= PECULIARITY_CREATION_MAX;
    const compensated = balance.disadvantageTotal >= balance.advantageTotal;
    return {
        valid: withinCount && compensated,
        advCount,
        disCount,
        maxPerKind: PECULIARITY_CREATION_MAX,
        withinCount,
        compensated,
        ...balance,
    };
}

export function highestUnlockedStep(draft = {}) {
    if (!validateConceptStep(draft).valid) return 0;
    if (!validateAttributesStep(draft.attributes).valid) return 1;
    if (!validateTalentsStep(draft.talents).valid) return 2;
    if (!validateKnowledgeStep({ md: draft.attributes?.md ?? 0, selected: draft.knowledge }).valid)
        return 3;
    if (
        !validatePeculiaritiesStep({
            advantages: draft.advantages,
            disadvantages: draft.disadvantages,
        }).valid
    )
        return 4;
    return 5;
}

export function buildCreationActorUpdate(draft = {}) {
    const concept = validateConceptStep(draft);
    const attrs = validateAttributesStep(draft.attributes);
    const talents = validateTalentsStep(draft.talents);
    const knowledge = validateKnowledgeStep({
        md: draft.attributes?.md ?? 0,
        selected: draft.knowledge ?? [],
    });
    const peculiarities = validatePeculiaritiesStep({
        advantages: draft.advantages ?? [],
        disadvantages: draft.disadvantages ?? [],
    });
    if (!concept.valid || !attrs.valid || !talents.valid || !knowledge.valid || !peculiarities.valid) {
        throw new Error('Character creation draft is incomplete or invalid');
    }
    const { pvMax, pbMax } = attrs.derived;
    return {
        actorUpdate: {
            name: concept.name,
            ...(draft.img ? { img: String(draft.img) } : {}),
            'system.concept': String(draft.concept ?? '').trim(),
            'system.attributes.cor.value': Number(draft.attributes.cor),
            'system.attributes.md.value': Number(draft.attributes.md),
            'system.attributes.esp.value': Number(draft.attributes.esp),
            'system.resources.pv.value': pvMax,
            'system.resources.pv.max': pvMax,
            'system.resources.pb.value': pbMax,
            'system.resources.pb.max': pbMax,
            'system.resources.pc.value': knowledge.remaining,
            'system.created': true,
            'system.editMode': false,
        },
        talents: talents.talents,
        remainingPc: knowledge.remaining,
    };
}
