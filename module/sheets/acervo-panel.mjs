/**
 * Acervo Narrativo: painel próprio (ApplicationV2, janela com moldura) aberto pelo J, independente do Diário.
 * Modo leitura: modelo de apresentação + puzzle de decifrar. Modo edição (GM): formulário no próprio painel.
 * Dados no setting de mundo `acervo` (ver module/rules/acervo.mjs).
 */
import { SYSTEM_ID } from '../config.mjs';
import {
    ACERVO_ANIMATIONS,
    ACERVO_ANIMATION_LABELS,
    ACERVO_CONTENT_TYPE_LABELS,
    ACERVO_FRAMINGS,
    ACERVO_FRAMING_LABELS,
    ACERVO_ICONS,
    ACERVO_PRESENTATION_ICONS,
    ACERVO_PRESENTATION_LABELS,
    ACERVO_SETTING,
    ACERVO_THEMES,
    ACERVO_THEME_LABELS,
    ACERVO_VISIBILITIES,
    ACERVO_VISIBILITY_LABELS,
    acervoAccentColor,
    acervoPuzzleLayout,
    deleteAcervoEntry,
    filterAcervoForUser,
    isAcervoPuzzleActive,
    parseAcervoPairs,
    upsertAcervoEntry,
} from '../rules/acervo.mjs';
import {
    ACERVO_PUZZLE_TYPE_LABELS,
    parseDeviceControls,
    parseInlinePuzzles,
} from '../rules/acervo-puzzles.mjs';
import { splitAcervoPages } from '../rules/acervo-models.mjs';
import { mountAcervoPuzzle, mountDeviceControls, mountInlinePuzzles } from './acervo-puzzle.mjs';
const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;
/** Select options for the edit form. */
function optionsFor(labels, current) {
    return Object.entries(labels).map(([key, label]) => ({
        key,
        label,
        selected: key === current,
    }));
}

function storedEntries() {
    const raw = game.settings?.get?.(SYSTEM_ID, ACERVO_SETTING);
    return Array.isArray(raw) ? raw : [];
}
/** Normalized entry visible to the current user, or null. */
function visibleEntry(entryId) {
    const entry = filterAcervoForUser(storedEntries(), {
        isGM: Boolean(game.user?.isGM),
        userId: game.user?.id ?? '',
    }).find((item) => item.id === entryId);
    return entry ?? null;
}
let acervoPanel = null;
/** Opens (or reuses) the Acervo panel. `edit` is honored for the GM only. */
export function openAcervoPanel(entryId, { edit = false } = {}) {
    const editable = Boolean(edit) && Boolean(game.user?.isGM);
    if (acervoPanel?.rendered) {
        acervoPanel._entryId = entryId;
        acervoPanel._edit = editable;
        return acervoPanel.render({
            force: true,
        });
    }
    acervoPanel = new BrumasAcervoPanelSheet({
        entryId,
        edit: editable,
    });
    return acervoPanel.render(true);
}
/** Keeps an open panel in sync with setting updates (view mode only, never clobbers an edit in progress). */
export function refreshOpenAcervoPanel() {
    if (!acervoPanel?.rendered || acervoPanel._edit) return;
    acervoPanel.render({
        force: false,
    });
}
export class BrumasAcervoPanelSheet extends HandlebarsApplicationMixin(ApplicationV2) {
    constructor(options = {}) {
        super(options);
        this._entryId = options.entryId ?? null;
        this._edit = Boolean(options.edit) && Boolean(game.user?.isGM);
        this._previewMode = 'gm'; // 'gm' | 'player' | 'obs'
    }
    static DEFAULT_OPTIONS = {
        id: 'brumas-acervo-panel',
        tag: 'form',
        classes: ['brumas', 'brumas-dialog', 'brumas-acervo-panel'],
        window: {
            icon: 'fa-solid fa-box-archive',
            resizable: true,
        },
        // Altura fixa (redimensionável): o .window-content do ApplicationV2 tem overflow hidden; quem rola é a part.
        position: {
            width: 640,
            height: 720,
        },
        form: {
            // Nome sem `#on...` de propósito: o teste de templates lê `#on*` como action de botão.
            handler: BrumasAcervoPanelSheet.#submitAcervoForm,
            closeOnSubmit: false,
            submitOnChange: false,
        },
        actions: {
            editEntry: BrumasAcervoPanelSheet.#onEditEntry,
            cancelEdit: BrumasAcervoPanelSheet.#onCancelEdit,
            deleteEntry: BrumasAcervoPanelSheet.#onDeleteEntry,
            closePanel: BrumasAcervoPanelSheet.#onClosePanel,
            openForTable: BrumasAcervoPanelSheet.#onOpenForTable,
            sendToScene: BrumasAcervoPanelSheet.#onSendToScene,
            togglePin: BrumasAcervoPanelSheet.#onTogglePin,
            setPreview: BrumasAcervoPanelSheet.#onSetPreview,
            releasePuzzle: BrumasAcervoPanelSheet.#onReleasePuzzle,
        },
    };
    static PARTS = {
        main: {
            template: 'systems/brumas-rpg/templates/app/acervo-panel.hbs',
            // "" = o próprio elemento da part é o container de scroll; preserva o scrollTop entre renders.
            scrollable: [''],
        },
    };
    get title() {
        return visibleEntry(this._entryId)?.name || game.i18n.localize('BRUMAS.Acervo.title');
    }
    /** @override */
    async _prepareContext(options) {
        const context = await super._prepareContext(options);
        const isGM = Boolean(game.user?.isGM);
        const entry = visibleEntry(this._entryId);
        context.isGM = isGM;
        context.missing = !entry;
        if (!entry) return context;
        if (this._edit && isGM) {
            context.isEdit = true;
            context.entry = entry;
            context.contentTypeOptions = optionsFor(ACERVO_CONTENT_TYPE_LABELS, entry.contentType);
            context.visibilityOptions = optionsFor(ACERVO_VISIBILITY_LABELS, entry.visibility);
            context.playerOptions = (game.users?.contents ?? [])
                .filter((user) => !user.isGM)
                .map((user) => ({
                    id: user.id,
                    name: user.name,
                    selected: entry.playerIds.includes(user.id),
                }));
            context.presentationOptions = optionsFor(
                ACERVO_PRESENTATION_LABELS,
                entry.presentation
            ).map((opt) => ({
                ...opt,
                icon: ACERVO_PRESENTATION_ICONS[opt.key] || 'fa-file-lines',
            }));
            context.themeOptions = optionsFor(ACERVO_THEME_LABELS, entry.theme);
            context.animationOptions = optionsFor(ACERVO_ANIMATION_LABELS, entry.animation);
            context.framingOptions = optionsFor(ACERVO_FRAMING_LABELS, entry.framing);
            context.puzzleTypeOptions = optionsFor(
                ACERVO_PUZZLE_TYPE_LABELS,
                entry.puzzle.type ?? 'symbols'
            );
            context.iconChoices = ACERVO_ICONS.map((icon) => ({
                icon,
                selected: entry.icon === icon,
            }));
            context.tagsText = entry.tags.join(', ');
            context.commandsText = entry.commands.join('\n');
            return context;
        }
        const puzzleType = entry.puzzle.type ?? 'symbols';
        const active = isAcervoPuzzleActive(entry.puzzle);
        const accent = acervoAccentColor(entry.markerColor);
        const effectiveAsPlayer =
            !isGM || this._previewMode === 'player' || this._previewMode === 'obs';
        const obsBlocked = this._previewMode === 'obs' && !entry.obsVisible;
        const enrichedRaw = await foundry.applications.ux.TextEditor.implementation.enrichHTML(
            entry.content,
            {
                secrets: !effectiveAsPlayer,
            }
        );
        const inlineParsed = parseInlinePuzzles(enrichedRaw);
        const pages = splitAcervoPages(inlineParsed.html, entry.presentation);
        const deviceHotspots =
            entry.presentation === 'device' ? parseDeviceControls(entry.deviceControls) : [];
        context.name = entry.name;
        context.canEdit = isGM;
        context.previewMode = isGM ? this._previewMode : 'player';
        context.isPreviewGM = context.previewMode === 'gm';
        context.isPreviewPlayer = context.previewMode === 'player';
        context.isPreviewOBS = context.previewMode === 'obs';
        context.obsBlocked = obsBlocked;
        context.pinned = Boolean(entry.pinned);
        context.acervo = {
            presentation: entry.presentation,
            theme: entry.theme,
            animation: entry.animation,
            framing: entry.framing,
            imageUrl: entry.imageUrl,
            contentTypeLabel: ACERVO_CONTENT_TYPE_LABELS[entry.contentType],
            icon: entry.icon || ACERVO_PRESENTATION_ICONS[entry.presentation],
            systemName: entry.systemName,
            tags: entry.tags,
            commands: entry.commands,
            commandsJson: JSON.stringify(entry.commands ?? []),
            puzzleType,
            isSymbolsPuzzle: puzzleType === 'symbols' || puzzleType === 'connect',
            puzzleAnswer: entry.puzzle.answer ?? '',
            puzzleHint: entry.puzzle.hint ?? '',
            puzzleMaxAttempts: entry.puzzle.maxAttempts ?? 0,
            puzzleHintAfter: entry.puzzle.hintAfter ?? 2,
            prompt: entry.puzzle.prompt,
            pairs: entry.puzzle.pairs,
            accentStyle: accent ? `--brumas-acervo-accent: ${accent};` : '',
            puzzleActive: active,
            nodes:
                active && (puzzleType === 'symbols' || puzzleType === 'connect')
                    ? acervoPuzzleLayout(parseAcervoPairs(entry.puzzle.pairs).nodes)
                    : [],
            deviceHotspots,
            pages,
            hasMultiplePages: pages.length > 1,
            isDossierTabs: entry.presentation === 'dossier' && pages.length > 1,
            isFlipCard: entry.presentation === 'card' && pages.length > 1,
            // O Mestre (em modo Narrador) vê o conteúdo sempre; em modo Jogador/OBS precisa resolver antes.
            contentHidden: active && effectiveAsPlayer,
            enriched: inlineParsed.html,
        };
        return context;
    }
    /** @override */
    async _onRender(context, options) {
        await super._onRender?.(context, options);
        const puzzle = this.element?.querySelector('[data-acervo-puzzle]');
        if (puzzle) mountAcervoPuzzle(puzzle);
        mountInlinePuzzles(this.element);
        mountDeviceControls(this.element);
        const pager = this.element?.querySelector('[data-acervo-pager]');
        if (pager && !pager.dataset.pagerMounted) {
            pager.dataset.pagerMounted = 'true';
            const slides = [...pager.querySelectorAll('[data-acervo-page]')];
            const tabs = [...pager.querySelectorAll('[data-acervo-page-tab]')];
            const indicator = pager.querySelector('[data-acervo-page-indicator]');
            let cur = 0;
            const show = (idx) => {
                cur = ((idx % slides.length) + slides.length) % slides.length;
                slides.forEach((s, i) => s.toggleAttribute('hidden', i !== cur));
                tabs.forEach((t, i) => t.classList.toggle('is-active', i === cur));
                if (indicator) indicator.textContent = `${cur + 1} / ${slides.length}`;
            };
            pager.querySelector('[data-acervo-page-prev]')?.addEventListener('click', () => show(cur - 1));
            pager.querySelector('[data-acervo-page-next]')?.addEventListener('click', () => show(cur + 1));
            tabs.forEach((t, i) => t.addEventListener('click', () => show(i)));
            show(0);
        }
        // Contextual puzzle field visibility in GM edit form
        const pzSelect = this.element?.querySelector('[data-puzzle-type-select]');
        if (pzSelect && !pzSelect.dataset.bound) {
            pzSelect.dataset.bound = 'true';
            const syncPuzzleFields = () => {
                const v = pzSelect.value;
                const isNone = v === 'none';
                const isPairs = v === 'symbols' || v === 'connect' || v === 'match';
                const showPrompt = !isNone;
                const showAnswer = !isNone && !isPairs && v !== 'assemble';
                this.element.querySelector('[data-pz-prompt-wrap]')?.toggleAttribute('hidden', !showPrompt);
                this.element.querySelector('[data-pz-answer-wrap]')?.toggleAttribute('hidden', !showAnswer);
                this.element.querySelector('[data-pz-pairs-wrap]')?.toggleAttribute('hidden', !isPairs);
                this.element.querySelector('[data-pz-extras-wrap]')?.toggleAttribute('hidden', isNone);
            };
            pzSelect.addEventListener('change', syncPuzzleFields);
            syncPuzzleFields();
        }
    }
    /** @this {BrumasAcervoPanelSheet} */
    static async #onOpenForTable() {
        if (!game.user?.isGM || !this._entryId) return;
        game.socket?.emit('system.brumas-rpg', {
            type: 'acervoOpen',
            entryId: this._entryId,
        });
        ui.notifications?.info('Conteúdo enviado para abrir na tela dos jogadores com permissão.');
    }
    /** @this {BrumasAcervoPanelSheet} */
    static async #onSendToScene() {
        if (!game.user?.isGM || !this._entryId) return;
        const entry = visibleEntry(this._entryId);
        if (!entry) return;
        const ok = await game.brumas?.acervo?.adapter?.sendEntryToScene?.(entry);
        if (!ok) {
            ui.notifications?.warn('Ative uma cena no palco antes de enviar o ícone.');
            return;
        }
        ui.notifications?.info(`"${entry.name}" enviado para a cena ativa.`);
    }
    /** @this {BrumasAcervoPanelSheet} */
    static async #onTogglePin() {
        if (!game.user?.isGM || !this._entryId) return;
        const entry = visibleEntry(this._entryId);
        if (!entry) return;
        await game.settings.set(
            SYSTEM_ID,
            ACERVO_SETTING,
            upsertAcervoEntry(storedEntries(), {
                id: entry.id,
                pinned: !entry.pinned,
            })
        );
        await this.render({
            force: true,
        });
    }
    /** @this {BrumasAcervoPanelSheet} */
    static async #onSetPreview(event, target) {
        if (!game.user?.isGM) return;
        const mode = target?.dataset?.preview || 'gm';
        this._previewMode = mode;
        await this.render({
            force: true,
        });
    }
    /** @this {BrumasAcervoPanelSheet} */
    static async #onReleasePuzzle() {
        if (!game.user?.isGM) return;
        const content = this.element?.querySelector('[data-acervo-content]');
        if (content) content.removeAttribute('hidden');
        for (const box of this.element?.querySelectorAll('[data-inline-body]') ?? []) {
            box.removeAttribute('hidden');
        }
        ui.notifications?.info('Trechos protegidos liberados nesta leitura.');
    }
    /** @this {BrumasAcervoPanelSheet} */
    static async #onEditEntry() {
        if (!game.user?.isGM || this._edit) return;
        this._edit = true;
        await this.render({
            force: true,
        });
    }
    /** @this {BrumasAcervoPanelSheet} */
    static async #onCancelEdit() {
        this._edit = false;
        await this.render({
            force: true,
        });
    }
    /** @this {BrumasAcervoPanelSheet} */
    static async #onClosePanel() {
        await this.close();
    }
    /** @this {BrumasAcervoPanelSheet} */
    static async #onDeleteEntry() {
        if (!game.user?.isGM) return;
        const entry = visibleEntry(this._entryId);
        if (!entry) return;
        const i18n = game.i18n;
        const confirmed = await foundry.applications.api.DialogV2.confirm({
            classes: ['brumas', 'brumas-dialog'],
            window: {
                title: i18n.localize('BRUMAS.Acervo.deleteTitle'),
            },
            content: `<p>${foundry.utils.escapeHTML(
                i18n.format('BRUMAS.Acervo.deleteConfirm', { name: entry.name })
            )}</p>`,
            yes: {
                label: i18n.localize('BRUMAS.Acervo.delete'),
                icon: 'fa-solid fa-trash',
            },
            no: {
                label: i18n.localize('BRUMAS.Acervo.cancel'),
                icon: 'fa-solid fa-xmark',
            },
            rejectClose: false,
        });
        if (!confirmed) return;
        await game.settings.set(
            SYSTEM_ID,
            ACERVO_SETTING,
            deleteAcervoEntry(storedEntries(), entry.id)
        );
        await this.close();
    }
    /** @this {BrumasAcervoPanelSheet} */
    static async #submitAcervoForm(event, form, formData) {
        if (!game.user?.isGM) return;
        const data = formData.object;
        const playerIds = [...form.querySelectorAll('[data-acervo-player]:checked')].map(
            (input) => input.dataset.acervoPlayer
        );
        await game.settings.set(
            SYSTEM_ID,
            ACERVO_SETTING,
            upsertAcervoEntry(storedEntries(), {
                id: this._entryId,
                name: data.name,
                contentType: data.contentType,
                visibility: data.visibility,
                playerIds,
                icon: data.icon ?? '',
                systemName: data.systemName,
                tags: data.tags,
                commands: data.commands,
                presentation: data.presentation,
                theme: data.theme,
                animation: data.animation,
                framing: data.framing,
                imageUrl: data.imageUrl,
                markerColor: data.markerColor,
                pinned: Boolean(data.pinned),
                obsVisible: Boolean(data.obsVisible),
                deviceControls: data.deviceControls ?? '',
                content: data.content,
                puzzle: {
                    type: data.puzzleType ?? 'symbols',
                    prompt: data.prompt,
                    pairs: data.pairs,
                    answer: data.puzzleAnswer ?? '',
                    hint: data.puzzleHint ?? '',
                    maxAttempts: Number(data.puzzleMaxAttempts ?? 0) || 0,
                    hintAfter: Number(data.puzzleHintAfter ?? 2) || 2,
                },
            })
        );
        this._edit = false;
        await this.render({
            force: true,
        });
    }
}
