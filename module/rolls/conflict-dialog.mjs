/**
 * Dialog that gathers the options of a Conflict Test for one Talent (brpg.pdf p.8).
 */
const TEMPLATE = 'systems/brumas-rpg/templates/dialog/roll-conflict.hbs';

/**
 * Ask the player how to build the pool. Resolves to rollConflict options, or null if dismissed.
 * Each Skill option carries the attribute of its tag ("fight:cor"), so "A or B" tags are chosen here.
 * @param {Actor} actor
 * @param {string} talent
 * @returns {Promise<object|null>}
 */
export async function promptConflict(actor, talent) {
    const config = CONFIG.BRUMAS;
    const i18n = game.i18n;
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
    const knowledge = actor.items
        .filter((item) => item.type === 'knowledge')
        .map((item) => ({ id: item.id, name: item.name, level: item.system.level }));

    const content = await foundry.applications.handlebars.renderTemplate(TEMPLATE, {
        skillOptions,
        knowledge,
        pb: actor.system.resources.pb,
    });

    return foundry.applications.api.DialogV2.prompt({
        classes: ['brumas', 'brumas-dialog'],
        window: {
            title: i18n.format('BRUMAS.Roll.dialogTitle', {
                talent: i18n.localize(config.talents[talent].label),
            }),
        },
        content,
        ok: {
            label: i18n.localize('BRUMAS.Roll.roll'),
            callback: (event, button) => readConflictForm(button.form),
        },
        rejectClose: false,
    });
}

/**
 * Read the dialog form into rollConflict options. Plain DOM access, no Foundry API.
 * @param {HTMLFormElement} form
 * @returns {object}
 */
export function readConflictForm(form) {
    const { elements } = form;
    const integer = (name) => {
        const value = Number(elements.namedItem(name)?.value);
        return Number.isFinite(value) ? Math.trunc(value) : 0;
    };
    const [skill, attribute] = String(elements.namedItem('skill')?.value ?? '').split(':');
    const advantage = integer('advantageDice');
    return {
        skill: skill || null,
        attribute: attribute || null,
        difficulty: integer('difficulty'),
        advantageDice: advantage > 0 ? [advantage] : [],
        narratorDice: integer('narratorDice'),
        bonusPoints: elements.namedItem('bonusPoint')?.checked ? 1 : 0,
        knowledgeIds: Array.from(
            form.querySelectorAll('input[name="knowledge"]:checked'),
            (input) => input.value
        ),
    };
}
