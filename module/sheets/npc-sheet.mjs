/**
 * NPC sheet (ApplicationV2) for Brumas RPG ("Criando NPCs").
 * Simplified conflict structure: Pressure & Resistance per Talent, Vitality with Life Modifier,
 * Absorption, and up to 5 registered attacks.
 */
import { NPC_MAX_ATTACKS } from '../rules/npc.mjs';
import { resourceBar } from '../rules/hud.mjs';
const { HandlebarsApplicationMixin } = foundry.applications.api;
const { ActorSheetV2 } = foundry.applications.sheets;
export class BrumasNpcSheet extends HandlebarsApplicationMixin(ActorSheetV2) {
    static DEFAULT_OPTIONS = {
        classes: ['brumas', 'sheet', 'actor', 'npc'],
        position: {
            width: 660,
            height: 740,
        },
        window: {
            resizable: true,
        },
        form: {
            submitOnChange: true,
        },
        actions: {
            addAttack: BrumasNpcSheet.#onAddAttack,
            deleteAttack: BrumasNpcSheet.#onDeleteAttack,
            postAttack: BrumasNpcSheet.#onPostAttack,
        },
    };
    static PARTS = {
        sheet: {
            template: 'systems/brumas-rpg/templates/actor/npc-sheet.hbs',
            scrollable: [''],
        },
    };
    /** @override */
    async _prepareContext(options) {
        const context = await super._prepareContext(options);
        const actor = this.document;
        const system = actor.system;
        const config = CONFIG.BRUMAS;
        const i18n = game.i18n;
        const warnings = (system.creationWarnings ?? []).map((warning) =>
            warning.code === 'aboveCreationMax'
                ? i18n.format('BRUMAS.Warning.aboveCreationMax', {
                      attribute: i18n.localize(config.attributes[warning.attribute].label),
                      value: warning.value,
                  })
                : i18n.format('BRUMAS.Warning.creationTotal', {
                      total: warning.total,
                  })
        );
        const condition = system.vitalityCondition;
        const pvMax = system.resources?.pv?.max ?? system.resources?.pv?.value ?? 0;
        const pvValue = system.resources?.pv?.value ?? 0;
        const talentChoices = Object.entries(config.talents).map(([key, talent]) => ({
            key,
            label: i18n.localize(talent.label),
        }));
        return Object.assign(context, {
            actor,
            system,
            warnings,
            pvBar: {
                ...resourceBar(pvValue, pvMax),
                value: pvValue,
                max: pvMax,
                valueText: `${pvValue} / ${pvMax}`,
                ariaValue: Math.max(0, Math.min(pvMax, pvValue)),
            },
            conditionKey: condition.key,
            conditionLabel: i18n.localize(config.npcVitalityConditions[condition.key].label),
            conditionPenalty: condition.penalty,
            incapacitated: condition.incapacitated,
            attributes: Object.entries(config.attributes).map(([key, attribute]) => ({
                key,
                label: attribute.label,
                abbr: attribute.abbr,
                value: system.attributes[key].value,
                path: `system.attributes.${key}.value`,
            })),
            talents: Object.entries(config.talents).map(([key, talent]) => ({
                key,
                label: talent.label,
                pressure: system.talents[key].pressure,
                resistance: system.talents[key].resistance,
                effectivePressure: system.talents[key].effectivePressure,
                effectiveResistance: system.talents[key].effectiveResistance,
                pressurePath: `system.talents.${key}.pressure`,
                resistancePath: `system.talents.${key}.resistance`,
            })),
            attacks: system.attacks.map((attack, index) => ({
                index,
                name: attack.name,
                talent: attack.talent,
                fullDamage: attack.fullDamage,
                partialDamage: attack.partialDamage,
                description: attack.description,
                effectivePressure: system.talents[attack.talent]?.effectivePressure ?? null,
            })),
            talentChoices,
            canAddAttack: system.attacks.length < NPC_MAX_ATTACKS,
            maxAttacks: NPC_MAX_ATTACKS,
        });
    }
    /** @override */
    async _onRender(context, options) {
        await super._onRender(context, options);
        const portrait = this.element?.querySelector('.brumas-portrait[data-action="editImage"]');
        if (!portrait) return;
        portrait.tabIndex = 0;
        portrait.setAttribute('role', 'button');
        portrait.addEventListener('keydown', (event) => {
            if (event.key !== 'Enter' && event.key !== ' ') return;
            event.preventDefault();
            portrait.click();
        });
    }
    /** @this {BrumasNpcSheet} */
    static async #onAddAttack() {
        const current = this.document.system.attacks.map((a) => ({
            ...a,
        }));
        if (current.length >= NPC_MAX_ATTACKS) return;
        current.push({
            name: '',
            talent: 'combat',
            fullDamage: 2,
            partialDamage: 1,
            description: '',
        });
        await this.document.update({
            'system.attacks': current,
        });
    }
    /** @this {BrumasNpcSheet} */
    static async #onDeleteAttack(event, target) {
        const index = Number(target.dataset.index);
        if (!Number.isInteger(index)) return;
        const current = this.document.system.attacks.map((a) => ({
            ...a,
        }));
        current.splice(index, 1);
        await this.document.update({
            'system.attacks': current,
        });
    }
    /** @this {BrumasNpcSheet} */
    static async #onPostAttack(event, target) {
        const index = Number(target.dataset.index);
        if (!Number.isInteger(index)) return;
        try {
            await this.document.postNpcAttack(index);
        } catch (err) {
            ui.notifications.error(err.message);
            console.error(err);
        }
    }
}
