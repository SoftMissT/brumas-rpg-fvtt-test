/**
 * Tela de boas-vindas do Brumas RPG.
 * Aparece uma única vez por usuário em cada mundo (flag do próprio User, que é um documento do mundo),
 * tanto para o Mestre quanto para os jogadores, e pode ser reaberta pelo Grimório (J).
 */
import { SYSTEM_ID } from '../config.mjs';
import { escapeHtml } from '../catalog/build.mjs';

const SPLASH_ID = 'brumas-welcome-splash';
const SEEN_FLAG = 'welcomeSeen';
const ART = 'systems/brumas-rpg/assets/branding/welcome-jogue-brumas.webp';
const LOGO = 'systems/brumas-rpg/assets/branding/brumas-logo.webp';

/** Whether the current user already dismissed the welcome screen in this world. */
export function hasSeenWelcome(user = game.user) {
    return Boolean(user?.getFlag?.(SYSTEM_ID, SEEN_FLAG));
}

/**
 * Whether the splash is on screen and not already leaving. The Grimório checks this so its Escape handler
 * leaves the keypress to the splash (which listens in the document phase, after the hub's window listener).
 */
export function isWelcomeSplashOpen() {
    const root = typeof document === 'undefined' ? null : document.getElementById(SPLASH_ID);
    return Boolean(root) && !root.dataset.closing;
}

/** Close the splash (with exit animation) and optionally remember it for this user. */
async function closeSplash(root, { remember = true } = {}) {
    if (!root || root.dataset.closing) return;
    root.dataset.closing = '1';
    root.classList.add('brumas-welcome--leaving');
    document.removeEventListener('keydown', root._brumasKey, true);
    if (remember && !hasSeenWelcome()) {
        try {
            await game.user.setFlag(SYSTEM_ID, SEEN_FLAG, true);
        } catch (err) {
            console.warn('Brumas RPG | não foi possível salvar a flag de boas-vindas', err);
        }
    }
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    window.setTimeout(() => root.remove(), reduced ? 0 : 420);
}

/**
 * Show the welcome splash now.
 * @param {{ remember?: boolean }} [options] remember=false when reopened from the Grimório.
 */
export function showWelcomeSplash({ remember = true } = {}) {
    if (typeof document === 'undefined') return null;
    document.getElementById(SPLASH_ID)?.remove();
    const i18n = game.i18n;
    const isGM = Boolean(game.user?.isGM);
    const name = game.user?.name ?? '';
    const roleLine = escapeHtml(
        i18n.localize(isGM ? 'BRUMAS.Welcome.gmLine' : 'BRUMAS.Welcome.playerLine')
    );
    const root = document.createElement('div');
    root.id = SPLASH_ID;
    root.className = 'brumas brumas-welcome';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.setAttribute('aria-labelledby', 'brumas-welcome-title');
    root.innerHTML = `
      <div class="brumas-welcome-backdrop" data-welcome-close></div>
      <section class="brumas-welcome-card">
        <figure class="brumas-welcome-art">
          <img src="${ART}" alt="${escapeHtml(i18n.localize('BRUMAS.Welcome.artAlt'))}" draggable="false">
        </figure>
        <div class="brumas-welcome-body">
          <img class="brumas-welcome-logo" src="${LOGO}" alt="" aria-hidden="true" draggable="false">
          <p class="brumas-welcome-kicker">${escapeHtml(i18n.format('BRUMAS.Welcome.kicker', { name }))}</p>
          <h2 id="brumas-welcome-title" class="brumas-welcome-title">${escapeHtml(i18n.localize('BRUMAS.Welcome.title'))}</h2>
          <p class="brumas-welcome-lead">${escapeHtml(i18n.localize('BRUMAS.Welcome.lead'))}</p>
          <p class="brumas-welcome-role">${roleLine}</p>
          <ul class="brumas-welcome-tips">
            <li><kbd>J</kbd><span>${escapeHtml(i18n.localize('BRUMAS.Welcome.tipGrimorio'))}</span></li>
            <li><i class="fa-solid fa-dice-d20" aria-hidden="true"></i><span>${escapeHtml(i18n.localize('BRUMAS.Welcome.tipRoll'))}</span></li>
            <li><i class="fa-solid fa-layer-group" aria-hidden="true"></i><span>${escapeHtml(i18n.localize('BRUMAS.Welcome.tipCards'))}</span></li>
          </ul>
          <div class="brumas-welcome-actions">
            <button type="button" class="brumas-welcome-btn brumas-welcome-btn--primary" data-welcome-start>
              ${escapeHtml(i18n.localize('BRUMAS.Welcome.start'))}
            </button>
            <button type="button" class="brumas-welcome-btn" data-welcome-grimorio>
              <kbd>J</kbd> ${escapeHtml(i18n.localize('BRUMAS.Welcome.openGrimorio'))}
            </button>
          </div>
        </div>
      </section>
    `;
    document.body.appendChild(root);
    root.querySelector('[data-welcome-start]')?.focus();
    root.addEventListener('click', async (event) => {
        if (event.target.closest('[data-welcome-start], [data-welcome-close]')) {
            await closeSplash(root, { remember });
        } else if (event.target.closest('[data-welcome-grimorio]')) {
            await closeSplash(root, { remember });
            await game.brumas?.hub?.toggle({ tab: 'rules', forceOpen: true });
        }
    });
    root._brumasKey = (event) => {
        if (event.key === 'Escape') {
            event.preventDefault();
            event.stopPropagation();
            closeSplash(root, { remember });
        }
    };
    document.addEventListener('keydown', root._brumasKey, true);
    return root;
}

/** On `ready`: show once per user per world. */
export function maybeShowWelcomeSplash() {
    if (hasSeenWelcome()) return;
    // Let the canvas and sidebars settle first so the entrance animation is not janky.
    window.setTimeout(() => showWelcomeSplash({ remember: true }), 600);
}
