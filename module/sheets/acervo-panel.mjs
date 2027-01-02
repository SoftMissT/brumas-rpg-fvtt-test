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
import { ACERVO_PUZZLE_TYPE_LABELS } from '../rules/acervo-puzzles.mjs';
import { mountAcervoPuzzle } from './acervo-puzzle.mjs';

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
        return acervoPanel.render({ force: true });
    }
    acervoPanel = new BrumasAcervoPanelSheet({ entryId, edit: editable });
    return acervoPanel.render(true);
}

/** Keeps an open panel in sync with setting updates (view mode only, never clobbers an edit in progress). */
export function refreshOpenAcervoPanel() {
    if (!acervoPanel?.rendered || acervoPanel._edit) return;
    acervoPanel.render({ force: false });
}

export class BrumasAcervoPanelSheet extends HandlebarsApplicationMixin(ApplicationV2) {
    constructor(options = {}) {
        super(options);
        this._entryId = options.entryId ?? null;
        this._edit = Boolean(options.edit) && Boolean(game.user?.isGM);
    }

    static DEFAULT_OPTIONS = {
        id: 'brumas-acervo-panel',
        tag: 'form',
        classes: ['brumas', 'brumas-dialog', 'brumas-acervo-panel'],
        window: { icon: 'fa-solid fa-box-archive', resizable: true },
        // Altura fixa (redimensionável): o .window-content do ApplicationV2 tem overflow hidden; quem rola é a part.
        position: { width: 640, height: 720 },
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
            );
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
        context.name = entry.name;
        context.canEdit = isGM;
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
            isSymbolsPuzzle: puzzleType === 'symbols',
            puzzleAnswer: entry.puzzle.answer ?? '',
            prompt: entry.puzzle.prompt,
            pairs: entry.puzzle.pairs,
            accentStyle: accent ? `--brumas-acervo-accent: ${accent};` : '',
            puzzleActive: active,
            nodes:
                active && puzzleType === 'symbols'
                    ? acervoPuzzleLayout(parseAcervoPairs(entry.puzzle.pairs).nodes)
                    : [],
            // O Mestre vê o conteúdo sempre; o jogador decifra o puzzle primeiro.
            contentHidden: active && !isGM,
            enriched: await foundry.applications.ux.TextEditor.implementation.enrichHTML(
                entry.content,
                {
                    secrets: isGM,
                }
            ),
        };
        return context;
    }

    /** @override */
    async _onRender(context, options) {
        await super._onRender?.(context, options);
        const puzzle = this.element?.querySelector('[data-acervo-puzzle]');
        if (puzzle) mountAcervoPuzzle(puzzle);
    }

    /** @this {BrumasAcervoPanelSheet} */
    static async #onEditEntry() {
        if (!game.user?.isGM || this._edit) return;
        this._edit = true;
        await this.render({ force: true });
    }

    /** @this {BrumasAcervoPanelSheet} */
    static async #onCancelEdit() {
        this._edit = false;
        await this.render({ force: true });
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
            window: { title: i18n.localize('BRUMAS.Acervo.deleteTitle') },
            content: `<p>${foundry.utils.escapeHTML(
                i18n.format('BRUMAS.Acervo.deleteConfirm', { name: entry.name })
            )}</p>`,
            yes: { label: i18n.localize('BRUMAS.Acervo.delete'), icon: 'fa-solid fa-trash' },
            no: { label: i18n.localize('BRUMAS.Acervo.cancel'), icon: 'fa-solid fa-xmark' },
            rejectClose: false,
        });
        if (confirmed !== true) return;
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
                content: data.content,
                puzzle: {
                    type: data.puzzleType ?? 'symbols',
                    prompt: data.prompt,
                    pairs: data.pairs,
                    answer: data.puzzleAnswer ?? '',
                },
            })
        );
        this._edit = false;
        await this.render({ force: true });
    }
}
