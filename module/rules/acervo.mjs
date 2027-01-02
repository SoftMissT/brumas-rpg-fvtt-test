/**
 * Acervo Narrativo (Grimório): entradas do painel próprio guardadas no setting de mundo `acervo`
 * (mesmo padrão de Missões/Dossiê) + lógica pura do puzzle de ligar símbolos para decifrar o conteúdo.
 * Zero globais do Foundry: o painel e o hub só passam e recebem dados simples.
 */
import { ACERVO_PUZZLE_TYPES } from './acervo-puzzles.mjs';

export const ACERVO_SETTING = 'acervo';
export const ACERVO_VISIBILITIES = Object.freeze(['hidden', 'gmOnly', 'public', 'selected']);
export const ACERVO_CONTENT_TYPES = Object.freeze([
    'document',
    'clue',
    'log',
    'transmission',
    'map',
]);
export const ACERVO_PRESENTATIONS = Object.freeze([
    'standard',
    'book',
    'card',
    'parchment',
    'letter',
    'terminal',
    'dossier',
    'newspaper',
    'gallery',
    'timeline',
    'panel',
    'device',
]);
/** Icon grid choices (Font Awesome solid classes present in Foundry's FA free set). */
export const ACERVO_ICONS = Object.freeze([
    'fa-file-lines',
    'fa-scroll',
    'fa-book',
    'fa-envelope',
    'fa-terminal',
    'fa-folder-open',
    'fa-newspaper',
    'fa-images',
    'fa-timeline',
    'fa-diagram-project',
    'fa-microchip',
    'fa-key',
    'fa-lock',
    'fa-lock-open',
    'fa-skull',
    'fa-eye',
    'fa-flask',
    'fa-map',
    'fa-compass',
    'fa-cube',
    'fa-ghost',
    'fa-bolt',
    'fa-moon',
    'fa-sun',
    'fa-star',
    'fa-heart',
    'fa-fire',
    'fa-leaf',
    'fa-anchor',
    'fa-crown',
    'fa-gem',
    'fa-shield',
    'fa-dragon',
    'fa-feather',
    'fa-coins',
    'fa-music',
]);
export const ACERVO_PRESENTATION_ICONS = Object.freeze({
    standard: 'fa-file-lines',
    book: 'fa-book',
    card: 'fa-clone',
    parchment: 'fa-scroll',
    letter: 'fa-envelope',
    terminal: 'fa-terminal',
    dossier: 'fa-folder-open',
    newspaper: 'fa-newspaper',
    gallery: 'fa-images',
    timeline: 'fa-timeline',
    panel: 'fa-diagram-project',
    device: 'fa-microchip',
});
export const ACERVO_THEMES = Object.freeze(['default', 'ember', 'gold', 'ice', 'violet']);
export const ACERVO_ANIMATIONS = Object.freeze(['none', 'fade', 'typewriter']);
export const ACERVO_FRAMINGS = Object.freeze(['cover', 'contain']);
export const ACERVO_PRESENTATION_LABELS = Object.freeze({
    standard: 'BRUMAS.Acervo.Presentation.standard',
    book: 'BRUMAS.Acervo.Presentation.book',
    card: 'BRUMAS.Acervo.Presentation.card',
    parchment: 'BRUMAS.Acervo.Presentation.parchment',
    letter: 'BRUMAS.Acervo.Presentation.letter',
    terminal: 'BRUMAS.Acervo.Presentation.terminal',
    dossier: 'BRUMAS.Acervo.Presentation.dossier',
    newspaper: 'BRUMAS.Acervo.Presentation.newspaper',
    gallery: 'BRUMAS.Acervo.Presentation.gallery',
    timeline: 'BRUMAS.Acervo.Presentation.timeline',
    panel: 'BRUMAS.Acervo.Presentation.panel',
    device: 'BRUMAS.Acervo.Presentation.device',
});
export const ACERVO_THEME_LABELS = Object.freeze({
    default: 'BRUMAS.Acervo.Theme.default',
    ember: 'BRUMAS.Acervo.Theme.ember',
    gold: 'BRUMAS.Acervo.Theme.gold',
    ice: 'BRUMAS.Acervo.Theme.ice',
    violet: 'BRUMAS.Acervo.Theme.violet',
});
export const ACERVO_ANIMATION_LABELS = Object.freeze({
    none: 'BRUMAS.Acervo.Animation.none',
    fade: 'BRUMAS.Acervo.Animation.fade',
    typewriter: 'BRUMAS.Acervo.Animation.typewriter',
});
export const ACERVO_FRAMING_LABELS = Object.freeze({
    cover: 'BRUMAS.Acervo.Framing.cover',
    contain: 'BRUMAS.Acervo.Framing.contain',
});
export const ACERVO_CONTENT_TYPE_LABELS = Object.freeze({
    document: 'BRUMAS.Acervo.ContentType.document',
    clue: 'BRUMAS.Acervo.ContentType.clue',
    log: 'BRUMAS.Acervo.ContentType.log',
    transmission: 'BRUMAS.Acervo.ContentType.transmission',
    map: 'BRUMAS.Acervo.ContentType.map',
});
export const ACERVO_VISIBILITY_LABELS = Object.freeze({
    hidden: 'BRUMAS.Acervo.Visibility.hidden',
    gmOnly: 'BRUMAS.Acervo.Visibility.gmOnly',
    public: 'BRUMAS.Acervo.Visibility.public',
    selected: 'BRUMAS.Acervo.Visibility.selected',
});

/** Only `#RRGGBB` is accepted, so the accent can go into a style attribute safely. */
export function acervoAccentColor(value) {
    const text = String(value ?? '').trim();
    return /^#[0-9a-fA-F]{6}$/.test(text) ? text : '';
}

/** Unique id for a new entry (timestamp alone collides inside the same millisecond). */
function newAcervoId() {
    return `acervo-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

/** Comma/newline separated tags (array or text), trimmed, deduplicated, max 12. */
function normalizeTags(value) {
    const source = Array.isArray(value) ? value : String(value ?? '').split(/[,\n]+/);
    const out = [];
    const seen = new Set();
    for (const item of source) {
        const text = String(item ?? '').trim();
        if (!text) continue;
        const key = text.toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        out.push(text);
        if (out.length >= 12) break;
    }
    return out;
}

/** Custom commands: one per line (array or text), trimmed, deduplicated, max 20. */
function normalizeCommands(value) {
    const source = Array.isArray(value) ? value : String(value ?? '').split(/\r?\n/);
    const out = [];
    const seen = new Set();
    for (const item of source) {
        const text = String(item ?? '').trim();
        if (!text) continue;
        const key = text.toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        out.push(text);
        if (out.length >= 20) break;
    }
    return out;
}

/** Normalize a raw acervo entry into a safe, predictable record (all fields always present). */
export function normalizeAcervoEntry(raw = {}) {
    const puzzle = raw.puzzle ?? {};
    return {
        id: String(raw.id ?? '').trim() || newAcervoId(),
        name: String(raw.name ?? '').trim() || 'Novo acervo',
        contentType: ACERVO_CONTENT_TYPES.includes(raw.contentType) ? raw.contentType : 'document',
        visibility: ACERVO_VISIBILITIES.includes(raw.visibility) ? raw.visibility : 'gmOnly',
        playerIds: Array.isArray(raw.playerIds)
            ? [...new Set(raw.playerIds.map((id) => String(id ?? '').trim()).filter(Boolean))]
            : [],
        icon: ACERVO_ICONS.includes(raw.icon) ? raw.icon : '',
        systemName: String(raw.systemName ?? '').trim(),
        tags: normalizeTags(raw.tags),
        commands: normalizeCommands(raw.commands),
        presentation: ACERVO_PRESENTATIONS.includes(raw.presentation)
            ? raw.presentation
            : 'standard',
        theme: ACERVO_THEMES.includes(raw.theme) ? raw.theme : 'default',
        animation: ACERVO_ANIMATIONS.includes(raw.animation) ? raw.animation : 'none',
        framing: ACERVO_FRAMINGS.includes(raw.framing) ? raw.framing : 'cover',
        imageUrl: String(raw.imageUrl ?? '').trim(),
        markerColor: acervoAccentColor(raw.markerColor),
        pinned: Boolean(raw.pinned),
        obsVisible: Boolean(raw.obsVisible),
        deviceControls: String(raw.deviceControls ?? '').trim(),
        content: String(raw.content ?? ''),
        puzzle: {
            type: ACERVO_PUZZLE_TYPES.includes(puzzle.type) ? puzzle.type : 'symbols',
            prompt: String(puzzle.prompt ?? '').trim(),
            pairs: String(puzzle.pairs ?? '').trim(),
            answer: String(puzzle.answer ?? '').trim(),
            hint: String(puzzle.hint ?? '').trim(),
            maxAttempts: Math.max(0, Number(puzzle.maxAttempts ?? 0) || 0),
            hintAfter: Math.max(0, Number(puzzle.hintAfter ?? 2) || 0),
            scope: puzzle.scope === 'table' ? 'table' : 'player',
        },
        updatedAt: Number.isFinite(Number(raw.updatedAt)) ? Number(raw.updatedAt) : Date.now(),
    };
}

/**
 * Visible entries for the current user. Players see `public` entries and `selected` entries that list their
 * userId; they NEVER see `gmOnly` or `hidden` entries. The GM sees everything.
 */
export function filterAcervoForUser(entries = [], { isGM = false, userId = '' } = {}) {
    if (!Array.isArray(entries)) return [];
    const viewer = String(userId ?? '');
    return entries
        .map((entry) => normalizeAcervoEntry(entry))
        .filter((entry) => {
            if (isGM) return true;
            if (entry.visibility === 'public') return true;
            if (entry.visibility === 'selected')
                return Boolean(viewer) && entry.playerIds.includes(viewer);
            return false;
        });
}

/** Free-text filter (name, system name, content type, tags, commands) — accent and case insensitive. */
export function filterAcervoEntries(entries = [], query = '') {
    const list = (Array.isArray(entries) ? entries : []).map((entry) =>
        normalizeAcervoEntry(entry)
    );
    const needle = normalizeText(query);
    if (!needle) return list;
    return list.filter((entry) =>
        normalizeText(
            [
                entry.name,
                entry.systemName,
                entry.contentType,
                ...entry.tags,
                ...entry.commands,
            ].join(' ')
        ).includes(needle)
    );
}

function normalizeText(value) {
    return String(value ?? '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .trim();
}

/** Insert or replace an entry by id, returning a new array (new entries go first). */
export function upsertAcervoEntry(entries = [], draft = {}) {
    const list = (Array.isArray(entries) ? entries : []).map((entry) =>
        normalizeAcervoEntry(entry)
    );
    const existing = list.find((entry) => entry.id === draft.id);
    const entry = normalizeAcervoEntry({ ...(existing ?? {}), ...draft, updatedAt: Date.now() });
    const idx = list.findIndex((item) => item.id === entry.id);
    if (idx === -1) return [entry, ...list];
    list[idx] = entry;
    return list;
}

/** Remove an entry by id, returning a new array. */
export function deleteAcervoEntry(entries = [], entryId) {
    return (Array.isArray(entries) ? entries : [])
        .map((entry) => normalizeAcervoEntry(entry))
        .filter((entry) => entry.id !== entryId);
}

/** One pair per line, "A | B"; blank lines and `#` comments are ignored. */
export function parseAcervoPairs(text = '') {
    const nodes = [];
    const seen = new Set();
    const edges = [];
    const seenEdges = new Set();
    for (const rawLine of String(text ?? '').split(/\r?\n/)) {
        const line = rawLine.trim();
        if (!line || line.startsWith('#')) continue;
        const parts = line.split('|');
        if (parts.length < 2) continue;
        const a = parts[0].trim();
        const b = parts[1].trim();
        if (!a || !b || a === b) continue;
        for (const label of [a, b]) {
            if (seen.has(label)) continue;
            seen.add(label);
            nodes.push({ id: label, label });
        }
        const key = edgeKey(a, b);
        if (seenEdges.has(key)) continue;
        seenEdges.add(key);
        edges.push({ a, b });
    }
    return { nodes, edges };
}

/** Undirected edge identity, independent of argument order. */
function edgeKey(a, b) {
    return a < b ? `${a}\u0000${b}` : `${b}\u0000${a}`;
}

/** Node positions in percent of the board, laid out clockwise on a circle. */
export function acervoPuzzleLayout(nodes = []) {
    const count = nodes.length;
    if (!count) return [];
    const circle = count === 1 ? 0 : 42;
    return nodes.map((node, index) => {
        const angle = -Math.PI / 2 + (2 * Math.PI * index) / count;
        return {
            id: node.id,
            label: node.label,
            x: Math.round((50 + circle * Math.cos(angle)) * 10) / 10,
            y: Math.round((50 + circle * Math.sin(angle)) * 10) / 10,
        };
    });
}

/** Initial puzzle state for one reader. Edges are `{ a, b }` node ids. */
export function emptyAcervoPuzzleState() {
    return { selected: null, edges: [] };
}

/**
 * Click on a node: first click selects; second click on another node links them (or unlinks when the pair is
 * already connected); clicking the selected node again deselects.
 */
export function connectAcervoNodes(state = emptyAcervoPuzzleState(), nodeId) {
    if (!nodeId) return state;
    const selected = state.selected ?? null;
    const edges = [...(state.edges ?? [])];
    if (selected === null) return { selected: nodeId, edges };
    if (selected === nodeId) return { selected: null, edges };
    const key = edgeKey(selected, nodeId);
    const at = edges.findIndex((edge) => edgeKey(edge.a, edge.b) === key);
    if (at >= 0) edges.splice(at, 1);
    else edges.push({ a: selected, b: nodeId });
    return { selected: null, edges };
}

/** Whether the player's connections match the solution edges exactly (order and direction ignored). */
export function isAcervoPuzzleSolved(state, solutionEdges = []) {
    const have = state?.edges ?? [];
    if (have.length !== solutionEdges.length) return false;
    const want = new Set(solutionEdges.map((edge) => edgeKey(edge.a, edge.b)));
    return have.every((edge) => want.has(edgeKey(edge.a, edge.b)));
}

/** Active puzzle: supports legacy `pairsText` string OR full `puzzle` object across all official types. */
export function isAcervoPuzzleActive(puzzleOrPairs = '') {
    if (puzzleOrPairs && typeof puzzleOrPairs === 'object') {
        const type = puzzleOrPairs.type ?? 'symbols';
        if (type === 'none') return false;
        if (type === 'symbols' || type === 'connect') return isAcervoPuzzleActive(puzzleOrPairs.pairs ?? '');
        return ACERVO_PUZZLE_TYPES.includes(type);
    }
    const puzzle = parseAcervoPairs(puzzleOrPairs);
    return puzzle.nodes.length >= 2 && puzzle.edges.length > 0;
}
