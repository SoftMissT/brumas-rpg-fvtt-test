/**
 * Creation macros for Brumas RPG (exposed as game.brumas.macros.* and shipped in the
 * "macros" compendium). Each function opens a DialogV2 form, accepts a catalog entry or
 * custom data and creates a world Item (Items sidebar) using module/catalog/build.mjs.
 * Kept free of top-level Foundry globals so the exports can be checked by plain Node tests.
 */
import { ADVANTAGES_CATALOG } from './catalog/advantages.mjs';
import { DISADVANTAGES_CATALOG } from './catalog/disadvantages.mjs';
import { KNOWLEDGE_CATALOG } from './catalog/knowledge.mjs';
import {
    ARMORS_CATALOG,
    POWERS_CATALOG,
    SHIELDS_CATALOG,
    WEAPONS_CATALOG,
} from './catalog/equipment.mjs';
import { TALENT_CATALOG } from './catalog/talents.mjs';
import {
    buildArmorItem,
    buildKnowledgeItem,
    buildPeculiarityItem,
    buildPowerItem,
    buildShieldItem,
    buildTalentItem,
    buildWeaponItem,
    escapeHtml,
    textToHtml,
} from './catalog/build.mjs';
import {
    flushBugEntriesToJournal,
    getBugEntries,
    recordManualBug,
} from './fx/bug-monitor.mjs';
/* -------------------------------------------- */
/*  Helpers                                     */
/* -------------------------------------------- */
const localize = (key) => game.i18n.localize(key);
const format = (key, data) => game.i18n.format(key, data);

function clampInt(value, min, max, fallback = min) {
    const number = Math.trunc(Number(value));
    if (!Number.isFinite(number)) return fallback;
    return Math.min(max, Math.max(min, number));
}

function optionsHtml(options, selected = '') {
    return options
        .map(
            ({ value, label }) =>
                `<option value="${escapeHtml(value)}"${value === selected ? ' selected' : ''}>${escapeHtml(label)}</option>`
        )
        .join('');
}

function optionGroupsHtml(groups) {
    return groups
        .map(
            ({ label, options }) =>
                `<optgroup label="${escapeHtml(label)}">${optionsHtml(options)}</optgroup>`
        )
        .join('');
}

function field(label, control) {
    return `<label class="brumas-field"><span>${escapeHtml(label)}</span>${control}</label>`;
}

function modelField(label, optionsHtmlContent) {
    return field(label, `<select name="model">${optionsHtmlContent}</select>`);
}

function customHint() {
    return `<p class="hint">${escapeHtml(localize('BRUMAS.Macro.customHint'))}</p>`;
}
async function promptDialog(titleKey, content, submitLabel) {
    const result = await foundry.applications.api.DialogV2.wait({
        classes: ['brumas', 'brumas-dialog'],
        window: {
            title: localize(titleKey),
        },
        content: `<div class="brumas-roll-dialog brumas-macro-dialog">${content}</div>`,
        buttons: [
            {
                action: 'create',
                label: submitLabel ?? localize('BRUMAS.Macro.create'),
                default: true,
                callback: (event, button) =>
                    new foundry.applications.ux.FormDataExtended(button.form).object,
            },
            {
                action: 'cancel',
                label: localize('BRUMAS.Macro.cancel'),
                callback: () => null,
            },
        ],
        rejectClose: false,
    });
    // DialogV2 troca o `null` do Cancelar pela string da ação ('cancel'), que é truthy: só objeto vale como envio.
    return result && typeof result === 'object' ? result : null;
}
async function createWorldItem(itemData) {
    const created = await CONFIG.Item.documentClass.create(itemData);
    if (!created) return null;
    ui.notifications.info(
        format('BRUMAS.Macro.created', {
            item: created.name,
        })
    );
    return created;
}

function customName(data) {
    const name = String(data.name ?? '').trim();
    if (!name) ui.notifications.warn(localize('BRUMAS.Macro.nameRequired'));
    return name;
}
/* -------------------------------------------- */
/*  Macro: create a Talent                      */
/* -------------------------------------------- */
export async function createTalent() {
    if (game.user && !game.user.isGM) {
        ui.notifications.warn(localize('BRUMAS.Error.gmOnlyTalent'));
        return null;
    }
    const talentOptions = optionsHtml(
        Object.entries(CONFIG.BRUMAS.talents).map(([key, entry]) => ({
            value: key,
            label: localize(entry.label),
        })),
        'combat'
    );
    const content = [
        `<div class="brumas-form-grid">`,
        field(localize('BRUMAS.Macro.talent'), `<select name="talent">${talentOptions}</select>`),
        field(
            localize('BRUMAS.Field.level'),
            `<input type="number" name="level" value="1" min="${CONFIG.BRUMAS.talentLevelMin}" max="${CONFIG.BRUMAS.talentLevelMax}" step="1">`
        ),
        `</div>`,
        `<p class="hint">${escapeHtml(localize('BRUMAS.Macro.talentHint'))}</p>`,
    ].join('');
    const data = await promptDialog('BRUMAS.Macro.talentTitle', content);
    if (!data) return null;
    const key = String(data.talent ?? '');
    if (!Object.hasOwn(CONFIG.BRUMAS.talents, key)) return null;
    const catalogTalent = TALENT_CATALOG.find((entry) => entry.key === key) ?? {
        key,
        name: localize(CONFIG.BRUMAS.talents[key].label),
        description: '',
    };
    const level = clampInt(
        data.level,
        CONFIG.BRUMAS.talentLevelMin,
        CONFIG.BRUMAS.talentLevelMax,
        1
    );
    return createWorldItem(
        buildTalentItem(catalogTalent, {
            level,
        })
    );
}
/* -------------------------------------------- */
/*  Macro: create a Peculiarity                 */
/* -------------------------------------------- */
export async function createPeculiarity() {
    const models =
        `<option value="custom">${escapeHtml(localize('BRUMAS.Macro.custom'))}</option>` +
        optionGroupsHtml([
            {
                label: localize('BRUMAS.Peculiarity.kind.advantage'),
                options: ADVANTAGES_CATALOG.map((entry, index) => ({
                    value: `adv:${index}`,
                    label: `${entry.name} (${entry.cost} PP)`,
                })),
            },
            {
                label: localize('BRUMAS.Peculiarity.kind.disadvantage'),
                options: DISADVANTAGES_CATALOG.map((entry, index) => ({
                    value: `dis:${index}`,
                    label: `${entry.name} (${entry.cost} PP)`,
                })),
            },
        ]);
    const kindOptions = optionsHtml(
        Object.entries(CONFIG.BRUMAS.peculiarityKinds).map(([value, entry]) => ({
            value,
            label: localize(entry.label),
        })),
        'advantage'
    );
    const attributeOptions = optionsHtml(
        ['', 'cor', 'md', 'esp'].map((value) => ({
            value,
            label: value
                ? localize(CONFIG.BRUMAS.attributes[value].label)
                : localize('BRUMAS.Attribute.none'),
        }))
    );
    const content = [
        modelField(localize('BRUMAS.Macro.model'), models),
        customHint(),
        field(localize('BRUMAS.Field.name'), `<input type="text" name="name" value="">`),
        `<div class="brumas-form-grid">`,
        field(localize('BRUMAS.Field.kind'), `<select name="kind">${kindOptions}</select>`),
        field(
            localize('BRUMAS.Attribute.label'),
            `<select name="attribute">${attributeOptions}</select>`
        ),
        field(
            localize('BRUMAS.Field.cost'),
            `<input type="number" name="cost" value="0" min="0" step="1">`
        ),
        `</div>`,
        field(
            localize('BRUMAS.Field.description'),
            `<textarea name="description" rows="3"></textarea>`
        ),
    ].join('');
    const data = await promptDialog('BRUMAS.Macro.peculiarityTitle', content);
    if (!data) return null;
    const model = String(data.model ?? 'custom');
    if (model.startsWith('adv:') || model.startsWith('dis:')) {
        const [prefix, indexText] = model.split(':');
        const entry = (prefix === 'adv' ? ADVANTAGES_CATALOG : DISADVANTAGES_CATALOG)[
            Number(indexText)
        ];
        if (!entry) return null;
        return createWorldItem(buildPeculiarityItem(entry));
    }
    const name = customName(data);
    if (!name) return null;
    const kind = data.kind === 'disadvantage' ? 'disadvantage' : 'advantage';
    const attribute = ['cor', 'md', 'esp'].includes(data.attribute) ? data.attribute : '';
    return createWorldItem({
        type: 'peculiarity',
        name,
        img: CONFIG.BRUMAS.icons.items.peculiarity,
        system: {
            kind,
            attribute,
            cost: clampInt(data.cost, 0, 999, 0),
            description: textToHtml(String(data.description ?? '')),
        },
    });
}
/* -------------------------------------------- */
/*  Macro: create a Knowledge                   */
/* -------------------------------------------- */
export async function createKnowledge() {
    const models =
        `<option value="custom">${escapeHtml(localize('BRUMAS.Macro.custom'))}</option>` +
        optionGroupsHtml(
            ['cor', 'md', 'esp']
                .map((attribute) => ({
                    label: localize(CONFIG.BRUMAS.attributes[attribute].label),
                    options: KNOWLEDGE_CATALOG.map((entry, index) => ({
                        entry,
                        index,
                    }))
                        .filter(({ entry }) => entry.attribute === attribute)
                        .map(({ entry, index }) => ({
                            value: `k:${index}`,
                            label: `${entry.name} - NT ${entry.nt} / NF ${entry.nf} / NS ${entry.ns}`,
                        })),
                }))
                .filter((group) => group.options.length)
        );
    const attributeOptions = optionsHtml(
        ['', 'cor', 'md', 'esp'].map((value) => ({
            value,
            label: value
                ? localize(CONFIG.BRUMAS.attributes[value].label)
                : localize('BRUMAS.Attribute.none'),
        }))
    );
    const content = [
        modelField(localize('BRUMAS.Macro.model'), models),
        customHint(),
        `<div class="brumas-form-grid">`,
        field(
            localize('BRUMAS.Field.level'),
            `<input type="number" name="level" value="1" min="${CONFIG.BRUMAS.knowledgeLevelMin}" max="${CONFIG.BRUMAS.knowledgeLevelMax}" step="1">`
        ),
        `</div>`,
        field(localize('BRUMAS.Field.name'), `<input type="text" name="name" value="">`),
        `<div class="brumas-form-grid">`,
        field(
            localize('BRUMAS.Attribute.label'),
            `<select name="attribute">${attributeOptions}</select>`
        ),
        field(
            localize('BRUMAS.Knowledge.nt'),
            `<input type="number" name="nt" value="0" min="0" max="9" step="1">`
        ),
        field(
            localize('BRUMAS.Knowledge.nf'),
            `<input type="number" name="nf" value="0" min="0" max="9" step="1">`
        ),
        field(
            localize('BRUMAS.Knowledge.ns'),
            `<input type="number" name="ns" value="0" min="0" max="9" step="1">`
        ),
        `</div>`,
        `<label class="brumas-checkbox"><input type="checkbox" name="highFantasy"> ${escapeHtml(localize('BRUMAS.Knowledge.highFantasy'))}</label>`,
        field(
            localize('BRUMAS.Field.description'),
            `<textarea name="description" rows="3"></textarea>`
        ),
    ].join('');
    const data = await promptDialog('BRUMAS.Macro.knowledgeTitle', content);
    if (!data) return null;
    const level = clampInt(
        data.level,
        CONFIG.BRUMAS.knowledgeLevelMin,
        CONFIG.BRUMAS.knowledgeLevelMax,
        1
    );
    const model = String(data.model ?? 'custom');
    if (model.startsWith('k:')) {
        const entry = KNOWLEDGE_CATALOG[Number(model.slice(2))];
        if (!entry) return null;
        return createWorldItem(
            buildKnowledgeItem(entry, {
                level,
            })
        );
    }
    const name = customName(data);
    if (!name) return null;
    const attribute = ['cor', 'md', 'esp'].includes(data.attribute) ? data.attribute : '';
    return createWorldItem({
        type: 'knowledge',
        name,
        img: CONFIG.BRUMAS.icons.items.knowledge,
        system: {
            level,
            attribute,
            nt: clampInt(data.nt, 0, 9, 0),
            nf: clampInt(data.nf, 0, 9, 0),
            ns: clampInt(data.ns, 0, 9, 0),
            highFantasy: Boolean(data.highFantasy),
            description: textToHtml(String(data.description ?? '')),
        },
    });
}
/* -------------------------------------------- */
/*  Macro: create Equipment                     */
/* -------------------------------------------- */
export async function createEquipment() {
    const models =
        `<option value="custom">${escapeHtml(localize('BRUMAS.Macro.custom'))}</option>` +
        optionGroupsHtml([
            {
                label: localize('BRUMAS.Equipment.Category.weapon'),
                options: WEAPONS_CATALOG.map((entry, index) => ({
                    value: `w:${index}`,
                    label: `${entry.name} - ${entry.damage}`,
                })),
            },
            {
                label: localize('BRUMAS.Equipment.Category.armor'),
                options: ARMORS_CATALOG.map((entry, index) => ({
                    value: `a:${index}`,
                    label: `${entry.name} - A${entry.absorption}/D${entry.durability}`,
                })),
            },
            {
                label: localize('BRUMAS.Equipment.Category.shield'),
                options: SHIELDS_CATALOG.map((entry, index) => ({
                    value: `s:${index}`,
                    label: `${entry.name} - +${entry.blockBonus}`,
                })),
            },
        ]);
    const categoryOptions = optionsHtml(
        Object.entries(CONFIG.BRUMAS.equipmentCategories).map(([value, entry]) => ({
            value,
            label: localize(entry.label),
        })),
        'item'
    );
    const content = [
        modelField(localize('BRUMAS.Macro.model'), models),
        customHint(),
        field(localize('BRUMAS.Field.name'), `<input type="text" name="name" value="">`),
        field(
            localize('BRUMAS.Equipment.category'),
            `<select name="category">${categoryOptions}</select>`
        ),
        field(
            localize('BRUMAS.Field.description'),
            `<textarea name="description" rows="3"></textarea>`
        ),
    ].join('');
    const data = await promptDialog('BRUMAS.Macro.equipmentTitle', content);
    if (!data) return null;
    const model = String(data.model ?? 'custom');
    if (model.startsWith('w:')) {
        const entry = WEAPONS_CATALOG[Number(model.slice(2))];
        return entry ? createWorldItem(buildWeaponItem(entry)) : null;
    }
    if (model.startsWith('a:')) {
        const entry = ARMORS_CATALOG[Number(model.slice(2))];
        return entry ? createWorldItem(buildArmorItem(entry)) : null;
    }
    if (model.startsWith('s:')) {
        const entry = SHIELDS_CATALOG[Number(model.slice(2))];
        return entry ? createWorldItem(buildShieldItem(entry)) : null;
    }
    const name = customName(data);
    if (!name) return null;
    const category = Object.hasOwn(CONFIG.BRUMAS.equipmentCategories, data.category)
        ? data.category
        : 'item';
    return createWorldItem({
        type: 'equipment',
        name,
        img: CONFIG.BRUMAS.icons.items.equipmentCategories[category],
        system: {
            category,
            description: textToHtml(String(data.description ?? '')),
        },
    });
}
/* -------------------------------------------- */
/*  Macro: create a Power                       */
/* -------------------------------------------- */
export async function createPower() {
    const models =
        `<option value="custom">${escapeHtml(localize('BRUMAS.Macro.custom'))}</option>` +
        optionGroupsHtml([
            {
                label: localize('BRUMAS.Section.powers'),
                options: POWERS_CATALOG.map((entry, index) => ({
                    value: `p:${index}`,
                    label: `${entry.name} - ${entry.damage}`,
                })),
            },
        ]);
    const talentOptions = optionsHtml(
        Object.entries(CONFIG.BRUMAS.talents).map(([value, entry]) => ({
            value,
            label: localize(entry.label),
        })),
        'occult'
    );
    const content = [
        modelField(localize('BRUMAS.Macro.model'), models),
        customHint(),
        field(localize('BRUMAS.Field.name'), `<input type="text" name="name" value="">`),
        field(
            localize('BRUMAS.Npc.attackTalent'),
            `<select name="talent">${talentOptions}</select>`
        ),
        field(
            localize('BRUMAS.Field.description'),
            `<textarea name="description" rows="3"></textarea>`
        ),
    ].join('');
    const data = await promptDialog('BRUMAS.Macro.powerTitle', content);
    if (!data) return null;
    const model = String(data.model ?? 'custom');
    if (model.startsWith('p:')) {
        const entry = POWERS_CATALOG[Number(model.slice(2))];
        return entry ? createWorldItem(buildPowerItem(entry)) : null;
    }
    const name = customName(data);
    if (!name) return null;
    const talent = Object.hasOwn(CONFIG.BRUMAS.talents, data.talent) ? data.talent : 'occult';
    return createWorldItem({
        type: 'power',
        name,
        img: CONFIG.BRUMAS.icons.items.power,
        system: {
            kind: 'magic',
            talent,
            description: textToHtml(String(data.description ?? '')),
        },
    });
}
/* -------------------------------------------- */
/*  Macro: GM Character Management Panel        */
/* -------------------------------------------- */
/**
 * GM-only macro to manage a Character sheet:
 *  - Habilitar/desabilitar modo edição da ficha (`system.editMode`)
 *  - Ativar/desativar personagem (`system.active`)
 *  - Adicionar XP (`system.xp`)
 *  - Adicionar Pontos de Conhecimento (`system.resources.pc.value`)
 * @param {Actor|string|null} [targetActor]
 */
export async function manageCharacter(targetActor = null) {
    if (game.user && !game.user.isGM) {
        ui.notifications.warn(localize('BRUMAS.Error.gmOnlyAction'));
        return null;
    }
    const allActors = Array.from(game.actors ?? []).filter((actor) => actor?.type === 'character');
    if (!allActors.length) {
        ui.notifications.warn(localize('BRUMAS.Macro.noCharacters'));
        return null;
    }
    const controlled = globalThis.canvas?.tokens?.controlled?.[0]?.actor;
    const resolvedInitial =
        (typeof targetActor === 'string'
            ? allActors.find((a) => a.id === targetActor)
            : targetActor) ??
        (controlled?.type === 'character' ? controlled : null) ??
        allActors[0];
    const initialActor = allActors.find((a) => a.id === resolvedInitial?.id) ?? allActors[0];
    const actorOptions = optionsHtml(
        allActors.map((actor) => ({
            value: actor.id,
            label: `${actor.name} (XP: ${actor.system?.xp ?? 0} · PC: ${actor.system?.resources?.pc?.value ?? 0})`,
        })),
        initialActor.id
    );
    const editChecked = initialActor.system?.editMode ? ' checked' : '';
    const activeChecked = initialActor.system?.active !== false ? ' checked' : '';
    const content = [
        field(
            localize('BRUMAS.Macro.selectCharacter'),
            `<select name="actorId">${actorOptions}</select>`
        ),
        `<div class="brumas-gm-toggles">`,
        `<label class="brumas-gm-toggle"><input type="checkbox" name="editMode"${editChecked}><span><strong>${escapeHtml(localize('BRUMAS.Macro.enableEditMode'))}</strong><small>${escapeHtml(localize('BRUMAS.Macro.enableEditModeHint'))}</small></span></label>`,
        `<label class="brumas-gm-toggle"><input type="checkbox" name="active"${activeChecked}><span><strong>${escapeHtml(localize('BRUMAS.Macro.activateCharacter'))}</strong><small>${escapeHtml(localize('BRUMAS.Macro.activateCharacterHint'))}</small></span></label>`,
        `</div>`,
        `<div class="brumas-form-grid">`,
        `<div class="brumas-gm-grant">`,
        field(
            localize('BRUMAS.Macro.addXp'),
            `<input type="number" name="xpDelta" value="0" step="1">`
        ),
        `<div class="brumas-gm-presets" data-target="xpDelta">`,
        `<button type="button" class="brumas-btn brumas-btn--ghost brumas-btn--xs" data-add="50">+50</button>`,
        `<button type="button" class="brumas-btn brumas-btn--ghost brumas-btn--xs" data-add="100">+100</button>`,
        `<button type="button" class="brumas-btn brumas-btn--ghost brumas-btn--xs" data-add="150">+150</button>`,
        `</div></div>`,
        `<div class="brumas-gm-grant">`,
        field(
            localize('BRUMAS.Macro.addPc'),
            `<input type="number" name="pcDelta" value="0" step="1">`
        ),
        `<div class="brumas-gm-presets" data-target="pcDelta">`,
        `<button type="button" class="brumas-btn brumas-btn--ghost brumas-btn--xs" data-add="1">+1</button>`,
        `<button type="button" class="brumas-btn brumas-btn--ghost brumas-btn--xs" data-add="2">+2</button>`,
        `<button type="button" class="brumas-btn brumas-btn--ghost brumas-btn--xs" data-add="3">+3</button>`,
        `</div></div>`,
        `</div>`,
    ].join('');
    const data = await foundry.applications.api.DialogV2.wait({
        classes: ['brumas', 'brumas-dialog', 'brumas-gm-dialog'],
        window: {
            title: localize('BRUMAS.Macro.gmPanelTitle'),
        },
        position: {
            width: 520,
        },
        content: `<div class="brumas-roll-dialog brumas-macro-dialog">${content}</div>`,
        render: (event, dialog) => {
            const root = dialog?.element;
            if (!root) return;
            const select = root.querySelector('select[name="actorId"]');
            const editBox = root.querySelector('input[name="editMode"]');
            const activeBox = root.querySelector('input[name="active"]');
            select?.addEventListener('change', () => {
                const chosen = allActors.find((a) => a.id === select.value);
                if (!chosen) return;
                if (editBox) editBox.checked = Boolean(chosen.system?.editMode);
                if (activeBox) activeBox.checked = chosen.system?.active !== false;
            });
            for (const btn of root.querySelectorAll('.brumas-gm-presets button[data-add]')) {
                btn.addEventListener('click', () => {
                    const targetName = btn.closest('.brumas-gm-presets')?.dataset.target;
                    const input = targetName
                        ? root.querySelector(`input[name="${targetName}"]`)
                        : null;
                    if (!input) return;
                    const current = Math.trunc(Number(input.value) || 0);
                    input.value = String(current + Math.trunc(Number(btn.dataset.add) || 0));
                });
            }
        },
        buttons: [
            {
                action: 'apply',
                label: localize('BRUMAS.Macro.apply'),
                default: true,
                callback: (event, button) =>
                    new foundry.applications.ux.FormDataExtended(button.form).object,
            },
            {
                action: 'cancel',
                label: localize('BRUMAS.Macro.cancel'),
                callback: () => null,
            },
        ],
        rejectClose: false,
    });
    if (!data || typeof data !== 'object') return null;
    const actor = allActors.find((a) => a.id === String(data.actorId ?? '')) ?? initialActor;
    const editMode = Boolean(data.editMode);
    const active = Boolean(data.active);
    const xpDelta = Math.trunc(Number(data.xpDelta) || 0);
    const pcDelta = Math.trunc(Number(data.pcDelta) || 0);
    const patch =
        typeof actor.applyGmManagement === 'function'
            ? await actor.applyGmManagement({
                  editMode,
                  active,
                  xpDelta,
                  pcDelta,
              })
            : await (async () => {
                  const next = {
                      'system.editMode': editMode,
                      'system.active': active,
                  };
                  if (xpDelta !== 0)
                      next['system.xp'] = Math.max(0, (actor.system?.xp ?? 0) + xpDelta);
                  if (pcDelta !== 0)
                      next['system.resources.pc.value'] = Math.max(
                          0,
                          (actor.system?.resources?.pc?.value ?? 0) + pcDelta
                      );
                  await actor.update(next);
                  return next;
              })();
    ui.notifications.info(
        format('BRUMAS.Macro.gmPanelApplied', {
            actor: actor.name,
            editMode: localize(editMode ? 'BRUMAS.Detail.yes' : 'BRUMAS.Detail.no'),
            active: localize(active ? 'BRUMAS.Detail.yes' : 'BRUMAS.Detail.no'),
            xp: xpDelta >= 0 ? `+${xpDelta}` : String(xpDelta),
            pc: pcDelta >= 0 ? `+${pcDelta}` : String(pcDelta),
        })
    );
    return {
        actor,
        patch,
        editMode,
        active,
        xpDelta,
        pcDelta,
    };
}

/* -------------------------------------------- */
/*  Macro: export bug & error pipeline to Journal */
/* -------------------------------------------- */

/**
 * Open a DialogV2 to inspect captured runtime bugs, optionally add a manual bug note,
 * and export everything (date, time, sanitized error pipeline) into a GM-only JournalEntry.
 */
export async function exportBugJournal() {
    if (game.user && !game.user.isGM && !game.user.can?.('JOURNAL_CREATE')) {
        ui.notifications.warn(localize('BRUMAS.Error.gmOnlyAction'));
        return null;
    }

    const current = getBugEntries();
    const content = [
        `<p class="hint">${escapeHtml(format('BRUMAS.Bug.capturedCount', { count: current.length }))}</p>`,
        field(
            localize('BRUMAS.Bug.manualNote'),
            `<textarea name="manualNote" rows="3" placeholder="${escapeHtml(localize('BRUMAS.Bug.manualPlaceholder'))}"></textarea>`
        ),
        `<label class="brumas-field brumas-checkbox">
          <input type="checkbox" name="clearAfter" checked>
          <span>${escapeHtml(localize('BRUMAS.Bug.clearAfterExport'))}</span>
        </label>`,
    ].join('');

    const data = await promptDialog('BRUMAS.Bug.dialogTitle', content, localize('BRUMAS.Bug.export'));
    if (!data) return null;

    const note = String(data.manualNote ?? '').trim();
    if (note) {
        recordManualBug({ message: note, severity: 'warning', location: 'macro:exportBugJournal' });
    }

    return flushBugEntriesToJournal({
        note,
        openSheet: true,
        clearAfter: Boolean(data.clearAfter),
        silent: false,
    });
}

/* -------------------------------------------- */
/*  Macro: open 6-step Character Creator        */
/* -------------------------------------------- */

/**
 * Open the 6-step Character Creator modal for an existing or newly created character Actor.
 * @param {Actor|string|null} [targetActor]
 */
export async function createCharacter(targetActor = null) {
    const characters = Array.from(game.actors ?? []).filter(
        (actor) => actor?.type === 'character' && actor.isOwner
    );
    const controlled = globalThis.canvas?.tokens?.controlled?.[0]?.actor;
    let actor =
        (typeof targetActor === 'string'
            ? characters.find((a) => a.id === targetActor)
            : targetActor) ??
        (controlled?.type === 'character' && controlled.isOwner ? controlled : null) ??
        game.user?.character ??
        characters[0] ??
        null;
    if (!actor && CONFIG.Actor?.documentClass) {
        actor = await CONFIG.Actor.documentClass.create({
            name: localize('TYPES.Actor.character'),
            type: 'character',
        });
    }
    if (!actor) return null;
    const { openCharacterCreator } = await import('./sheets/character-creator.mjs');
    return openCharacterCreator(actor);
}
