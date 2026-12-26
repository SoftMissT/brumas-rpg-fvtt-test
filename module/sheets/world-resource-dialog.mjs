/**
 * GM dialog to configure the World Custom Resource Bar (3rd bar on character sheets).
 * Allows each campaign/setting to define its own tracked pool (Energia, Cosmo, Sanidade, etc.).
 */
import { SYSTEM_ID } from '../config.mjs';
import { escapeHtml } from '../catalog/build.mjs';
import { WORLD_RESOURCE_COLORS, normalizeWorldResourceConfig } from '../rules/index.mjs';

export const WORLD_RESOURCE_SETTING = 'worldResource';

/** Read and normalize the current world custom resource config. */
export function getWorldResourceConfig() {
    const raw = game.settings?.get?.(SYSTEM_ID, WORLD_RESOURCE_SETTING);
    return normalizeWorldResourceConfig(raw);
}

/**
 * Open the GM configuration dialog for the world's 3rd resource bar.
 * @returns {Promise<object|null>} Updated config or null if cancelled.
 */
export async function promptWorldResourceConfig() {
    if (!game.user?.isGM) return null;
    const i18n = game.i18n;
    const current = getWorldResourceConfig();

    const colorOptions = WORLD_RESOURCE_COLORS.map(
        (color) =>
            `<option value="${color}"${current.color === color ? ' selected' : ''}>${escapeHtml(i18n.localize(`BRUMAS.WorldResource.Color.${color}`))}</option>`
    ).join('');

    const content = `
      <div class="brumas-mission-form">
        <label class="brumas-check">
          <input type="checkbox" name="enabled"${current.enabled ? ' checked' : ''}>
          <span>${escapeHtml(i18n.localize('BRUMAS.WorldResource.enabled'))}</span>
        </label>
        <div class="brumas-mission-form-row">
          <label class="brumas-field">
            <span class="brumas-label">${escapeHtml(i18n.localize('BRUMAS.WorldResource.name'))}</span>
            <input type="text" name="name" maxlength="32" value="${escapeHtml(current.name)}" placeholder="Energia, Cosmo, Sanidade">
          </label>
          <label class="brumas-field">
            <span class="brumas-label">${escapeHtml(i18n.localize('BRUMAS.WorldResource.abbr'))}</span>
            <input type="text" name="abbr" maxlength="6" value="${escapeHtml(current.abbr)}" placeholder="EN">
          </label>
        </div>
        <div class="brumas-mission-form-row">
          <label class="brumas-field">
            <span class="brumas-label">${escapeHtml(i18n.localize('BRUMAS.WorldResource.color'))}</span>
            <select name="color">${colorOptions}</select>
          </label>
          <label class="brumas-field">
            <span class="brumas-label">${escapeHtml(i18n.localize('BRUMAS.WorldResource.defaultMax'))}</span>
            <input type="number" name="defaultMax" min="1" max="999" step="1" value="${current.defaultMax}">
          </label>
        </div>
        <p class="brumas-hint">${escapeHtml(i18n.localize('BRUMAS.WorldResource.hint'))}</p>
      </div>
    `;

    const data = await foundry.applications.api.DialogV2.wait({
        classes: ['brumas', 'brumas-dialog'],
        window: { title: i18n.localize('BRUMAS.WorldResource.dialogTitle') },
        position: { width: 440 },
        content,
        buttons: [
            {
                action: 'save',
                icon: 'fa-solid fa-check',
                label: i18n.localize('BRUMAS.WorldResource.save'),
                default: true,
                callback: (event, button) =>
                    new foundry.applications.ux.FormDataExtended(button.form).object,
            },
            {
                action: 'cancel',
                icon: 'fa-solid fa-xmark',
                label: i18n.localize('BRUMAS.Missions.cancel'),
                callback: () => null,
            },
        ],
        rejectClose: false,
    });

    if (!data || typeof data !== 'object') return null;
    const next = normalizeWorldResourceConfig({
        enabled: Boolean(data.enabled),
        name: data.name,
        abbr: data.abbr,
        color: data.color,
        defaultMax: data.defaultMax,
    });
    await game.settings.set(SYSTEM_ID, WORLD_RESOURCE_SETTING, next);

    for (const actor of game.actors?.contents ?? []) {
        if (actor.type === 'character' && actor.sheet?.rendered) {
            actor.sheet.render({ force: false });
        }
    }
    return next;
}
