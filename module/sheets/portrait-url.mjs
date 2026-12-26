/**
 * Character portrait by URL (Imgur-friendly). The pure URL helpers have no Foundry globals
 * so the accepted link formats can be checked by plain Node tests.
 */
import { escapeHtml } from '../catalog/build.mjs';
const IMGUR_ID = /^[A-Za-z0-9]+$/;
/**
 * Candidate direct image URLs for a user-supplied portrait link, in probing order.
 * Imgur page links (`https://imgur.com/<id>`) are expanded to direct CDN candidates;
 * albums/gallery links are rejected (empty list). Relative Foundry paths pass through.
 * @param {string} input
 * @returns {string[]}
 */
export function candidateImageUrls(input) {
    const text = String(input ?? '').trim();
    if (!text) return [];
    if (text.startsWith('/')) return [text];
    let parsed;
    try {
        parsed = new URL(text);
    } catch {
        return [];
    }
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return [];
    const host = parsed.hostname.toLowerCase();
    const parts = parsed.pathname.split('/').filter(Boolean);
    if (host === 'imgur.com' || host === 'www.imgur.com' || host === 'm.imgur.com') {
        if (parts.length === 1 && IMGUR_ID.test(parts[0])) {
            return ['png', 'jpg', 'jpeg', 'webp'].map(
                (ext) => `https://i.imgur.com/${parts[0]}.${ext}`
            );
        }
        return [];
    }
    if (host === 'i.imgur.com') {
        if (parts.length !== 1 || !/^[A-Za-z0-9]+(\.[A-Za-z0-9]+)?$/.test(parts[0])) return [];
        if (/\.[A-Za-z0-9]+$/.test(parts[0])) return [`https://i.imgur.com/${parts[0]}`];
        return ['png', 'jpg', 'jpeg', 'webp'].map(
            (ext) => `https://i.imgur.com/${parts[0]}.${ext}`
        );
    }
    return [parsed.href];
}
/** Resolve true when the browser can decode the image URL. */
function imageLoads(url, timeout = 6000) {
    return new Promise((resolve) => {
        const image = new Image();
        const timer = setTimeout(() => resolve(false), timeout);
        image.onload = () => {
            clearTimeout(timer);
            resolve(true);
        };
        image.onerror = () => {
            clearTimeout(timer);
            resolve(false);
        };
        image.src = url;
    });
}
/** Ask for an image link and update the actor portrait after validating it. */
export async function promptPortraitUrl(actor) {
    const i18n = game.i18n;
    const content = `<div class="brumas-roll-dialog brumas-portrait-dialog">
    <label class="brumas-field">
      <span>${escapeHtml(i18n.localize('BRUMAS.Sheet.portraitUrlField'))}</span>
      <input type="text" name="url" value="" placeholder="${escapeHtml(i18n.localize('BRUMAS.Sheet.portraitUrlPlaceholder'))}" spellcheck="false" autocomplete="off">
    </label>
    <p class="hint">${escapeHtml(i18n.localize('BRUMAS.Sheet.portraitUrlHint'))}</p>
  </div>`;
    const data = await foundry.applications.api.DialogV2.wait({
        classes: ['brumas', 'brumas-dialog'],
        window: {
            title: i18n.localize('BRUMAS.Sheet.portraitUrlTitle'),
        },
        content,
        buttons: [
            {
                action: 'apply',
                label: i18n.localize('BRUMAS.Sheet.portraitUrlApply'),
                default: true,
                callback: (event, button) =>
                    new foundry.applications.ux.FormDataExtended(button.form).object,
            },
            {
                action: 'cancel',
                label: i18n.localize('BRUMAS.Macro.cancel'),
                callback: () => null,
            },
        ],
        rejectClose: false,
    });
    if (!data) return null;
    const candidates = candidateImageUrls(data.url);
    if (!candidates.length) {
        ui.notifications.warn(i18n.localize('BRUMAS.Error.portraitUrlInvalid'));
        return null;
    }
    let chosen = null;
    for (const url of candidates) {
        if (await imageLoads(url)) {
            chosen = url;
            break;
        }
    }
    if (!chosen) {
        ui.notifications.warn(i18n.localize('BRUMAS.Error.portraitLoadFailed'));
        return null;
    }
    await actor.update({
        img: chosen,
    });
    ui.notifications.info(i18n.localize('BRUMAS.Sheet.portraitUpdated'));
    return chosen;
}
