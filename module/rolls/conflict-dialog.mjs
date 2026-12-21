/**
 * Dialog that gathers the options of a Conflict Test for one Talent ("Rolando Dados", 8 steps):
 * Vitality -> Talent -> Skill -> Knowledge -> Advantages/Disadvantages -> Bonus Points -> Final Difficulty.
 * No top-level Foundry access: `readConflictForm` and the preview helpers run in plain Node tests.
 */
import { conflictDifficulty } from '../rules/index.mjs';

const TEMPLATE = 'systems/brumas-rpg/templates/dialog/roll-conflict.hbs';

/** Reduction options of "Teste de Conflito" (Narrator's call): none, -1, -2, -3. */
const REDUCTION_OPTIONS = Object.freeze([
    { value: 0, label: 'BRUMAS.Roll.reductionNone' },
    { value: 1, label: 'BRUMAS.Roll.reductionSmall' },
    { value: 2, label: 'BRUMAS.Roll.reductionClear' },
    { value: 3, label: 'BRUMAS.Roll.reductionDecisive' },
]);

/**
 * Ask the player how to build the pool. Resolves to rollConflict options, or null if dismissed.
 * Each Skill option carries the attribute of its tag ("fight:cor"), so "A or B" tags are chosen here.
 * Incapacitated characters (Inconsciente/Grave/Crítico/Morto) cannot roll: the dialog does not open.
 * @param {Actor} actor
 * @param {string} talent
 * @returns {Promise<object|null>}
 */
export async function promptConflict(actor, talent) {
    const config = CONFIG.BRUMAS;
    const i18n = game.i18n;
    const condition = actor.system.vitalityCondition ?? { key: 'healthy', dnModifier: 0 };
    if (condition.incapacitated) {
        ui.notifications.warn(i18n.localize('BRUMAS.Error.incapacitatedCannotRoll'));
        return null;
    }
    const vitalityDn = condition.dnModifier ?? 0;
    const attributeLabel = (key) =>
        `${i18n.localize(config.attributes[key].abbr)} ${actor.system.attributes[key].value}`;

    const skillOptions = [];
    for (const [key, skill] of Object.entries(config.skills)) {
        if (skill.talent !== talent) continue;
        for (const attribute of skill.tags) {
            skillOptions.push({
                value: `${key}:${attribute}`,
                label: `${i18n.localize(skill.label)} (${attributeLabel(attribute)})`,
            });
        }
    }
    const byName = (left, right) => left.name.localeCompare(right.name, i18n.lang);
    const knowledge = actor.items
        .filter((item) => item.type === 'knowledge')
        .map((item) => ({ id: item.id, name: item.name, level: item.system.level }))
        .sort(byName);
    const peculiarities = (kind) =>
        actor.items
            .filter((item) => item.type === 'peculiarity' && item.system.kind === kind)
            .map((item) => ({ id: item.id, name: item.name }))
            .sort(byName);

    const preview = conflictDifficulty({ baseDifficulty: 1, vitalityDnModifier: vitalityDn });
    const conditionLabel = config.npcVitalityConditions[condition.key]?.label;
    const content = await foundry.applications.handlebars.renderTemplate(TEMPLATE, {
        vitality: {
            label: conditionLabel ? i18n.localize(conditionLabel) : condition.key,
            dnModifier: vitalityDn,
            penalty: vitalityDn > 0,
            text:
                vitalityDn > 0
                    ? i18n.format('BRUMAS.Roll.vitalityPenalty', { dn: vitalityDn })
                    : i18n.localize('BRUMAS.Roll.vitalityNoPenalty'),
        },
        skillOptions,
        knowledge,
        advantages: peculiarities('advantage'),
        disadvantages: peculiarities('disadvantage'),
        reductionOptions: REDUCTION_OPTIONS,
        preview: { ...preview, tierLabel: tierText(preview.tier) },
        pb: actor.system.resources.pb,
    });

    return foundry.applications.api.DialogV2.prompt({
        classes: ['brumas', 'brumas-dialog'],
        window: {
            title: i18n.format('BRUMAS.Roll.dialogTitle', {
                talent: i18n.localize(config.talents[talent].label),
            }),
        },
        position: { width: 460 },
        content,
        // Live preview of the Final Difficulty. Optional: the roll works even if binding fails.
        render: (event, dialog) => {
            const root = dialog?.element ?? (dialog instanceof HTMLElement ? dialog : null);
            bindConflictPreview(root, { vitalityDnModifier: vitalityDn, tierText });
        },
        ok: {
            label: i18n.localize('BRUMAS.Roll.roll'),
            callback: (event, button) => readConflictForm(button.form),
        },
        rejectClose: false,
    });
}

/** Localized tier label ("Elevado"), or an empty string above 12 (no tier defined). */
function tierText(tier) {
    return tier ? game.i18n.localize(CONFIG.BRUMAS.difficultyTiers[tier].label) : '';
}

/**
 * Clamp a form value to an integer range. Non-numeric values fall back to `fallback`.
 * @param {unknown} value
 * @param {{min?: number, max?: number, fallback?: number}} [range]
 * @returns {number}
 */
function clampInteger(value, { min = -Infinity, max = Infinity, fallback = 0 } = {}) {
    const number = Number(value);
    if (value === null || value === undefined || !Number.isFinite(number)) return fallback;
    return Math.min(max, Math.max(min, Math.trunc(number)));
}

/**
 * Read the dialog form into rollConflict options. Plain DOM access, no Foundry API.
 * Values are clamped to the rules: Advantage 1..3 dice each, Disadvantage 0..3 DN each, reduction 0..3,
 * initial difficulty >= 1, Narrator dice >= 0, Bonus Points 0 or 1.
 * Names are informational; the actor resolves the names shown on the chat card from its own Items by id.
 * @param {HTMLFormElement} form
 * @returns {object}
 */
export function readConflictForm(form) {
    const { elements } = form;
    const field = (name) => elements.namedItem(name);
    const checked = (name) => Array.from(form.querySelectorAll(`input[name="${name}"]:checked`));
    const nameOf = (input) => input.dataset?.name ?? '';

    const [skill, attribute] = String(field('skill')?.value ?? '').split(':');
    const knowledge = checked('knowledge');
    const advantages = checked('advantage');
    const disadvantages = Array.from(form.querySelectorAll('input[data-disadvantage-id]'))
        .map((input) => ({
            id: input.dataset.disadvantageId,
            name: nameOf(input),
            dn: clampInteger(input.value, { min: 0, max: 3 }),
        }))
        .filter((entry) => entry.dn > 0);

    return {
        skill: skill || null,
        attribute: attribute || null,
        difficulty: clampInteger(field('difficulty')?.value, { min: 1, fallback: 1 }),
        knowledgeIds: knowledge.map((input) => input.value),
        knowledgeNames: knowledge.map(nameOf),
        advantageIds: advantages.map((input) => input.value),
        advantageNames: advantages.map(nameOf),
        advantageDice: advantages.map((input) =>
            clampInteger(field(`advantageDice-${input.value}`)?.value, {
                min: 1,
                max: 3,
                fallback: 1,
            })
        ),
        disadvantageIds: disadvantages.map((entry) => entry.id),
        disadvantageNames: disadvantages.map((entry) => entry.name),
        disadvantageDn: disadvantages.reduce((total, entry) => total + entry.dn, 0),
        difficultyReduction: clampInteger(field('difficultyReduction')?.value, { min: 0, max: 3 }),
        narratorDice: clampInteger(field('narratorDice')?.value, { min: 0 }),
        bonusPoints: field('bonusPoint')?.checked ? 1 : 0,
    };
}

/**
 * Final Difficulty preview for the current form values (same rule function as the roll).
 * @param {object} options   Output of readConflictForm.
 * @param {number} vitalityDnModifier
 * @returns {ReturnType<typeof conflictDifficulty>|null}   null when the values are not valid yet.
 */
export function previewFromForm(options, vitalityDnModifier = 0) {
    try {
        return conflictDifficulty({
            baseDifficulty: options.difficulty,
            vitalityDnModifier,
            disadvantageDn: options.disadvantageDn,
            reduction: options.difficultyReduction,
        });
    } catch {
        return null;
    }
}

/**
 * Keep the "Dificuldade Final" preview in sync with the form. Safe no-op when the markup is missing.
 * @param {HTMLElement|null} root   The dialog element.
 * @param {{vitalityDnModifier?: number, tierText?: (tier: string|null) => string}} [options]
 */
export function bindConflictPreview(
    root,
    { vitalityDnModifier = 0, tierText: tierLabel = () => '' } = {}
) {
    const container = root?.querySelector?.('.brumas-roll-dialog');
    const form = container?.closest?.('form');
    const output = container?.querySelector?.('[data-brumas-dn-preview]');
    if (!form || !output || container.dataset.previewBound === '1') return;
    container.dataset.previewBound = '1';
    const part = (key) => output.querySelector(`[data-dn-part="${key}"]`);
    const update = () => {
        const view = previewFromForm(readConflictForm(form), vitalityDnModifier);
        if (!view) return;
        for (const key of ['base', 'disadvantage', 'vitality', 'reduction', 'finalDifficulty']) {
            const node = part(key);
            if (node) node.textContent = String(view[key]);
        }
        const tierNode = part('tier');
        if (tierNode) tierNode.textContent = tierLabel(view.tier);
    };
    container.addEventListener('input', update);
    container.addEventListener('change', update);
    update();
}
