/**
 * Runtime bug monitor for Brumas RPG.
 * Captures uncaught window errors, unhandled Promise rejections, Foundry VTT's `error` hook,
 * and `console.error` calls into a bounded, CARDINAL-sanitized ring buffer, with automatic
 * debounced background flush to a GM-only JournalEntry.
 */
import {
    appendBugEntry,
    createBugEntry,
    formatBugReportHtml,
    formatBugTimestamp,
} from '../rules/bug-logger.mjs';

const AUTO_FLUSH_DELAY_MS = 4000;
const JOURNAL_ROLE_FLAG = 'bug-report-journal';

let entries = [];
let installed = false;
let inCapture = false;
let flushing = false;
let flushTimer = null;

function currentContext() {
    return {
        foundryVersion: globalThis.game?.version ?? '',
        systemVersion: globalThis.game?.system?.version ?? '',
        world: globalThis.game?.world?.id ?? '',
        userRole: globalThis.game?.user?.isGM ? 'GM' : 'Player',
    };
}

function isPrimaryActiveGM() {
    if (!globalThis.game?.ready || !globalThis.game?.user?.isGM) return false;
    const firstActiveGM = globalThis.game.users?.find((u) => u.isGM && u.active);
    return !firstActiveGM || firstActiveGM.id === globalThis.game.user.id;
}

function scheduleAutoFlush() {
    if (typeof window === 'undefined') return;
    if (!isPrimaryActiveGM()) return;
    if (flushTimer) window.clearTimeout(flushTimer);
    flushTimer = window.setTimeout(() => {
        flushTimer = null;
        if (entries.length === 0) return;
        flushBugEntriesToJournal({ openSheet: false, clearAfter: true, silent: true }).catch(() => {
            // Never loop if Foundry journal write itself fails.
        });
    }, AUTO_FLUSH_DELAY_MS);
}

function pushEntry(params) {
    if (inCapture) return;
    inCapture = true;
    try {
        const entry = createBugEntry({
            ...params,
            context: currentContext(),
        });
        entries = appendBugEntry(entries, entry);
        scheduleAutoFlush();
    } finally {
        inCapture = false;
    }
}

/** Record a manual bug report (e.g. visual or rule defect without a thrown exception). */
export function recordManualBug({ message, severity = 'warning', location = 'manual' } = {}) {
    pushEntry({
        source: 'manual',
        severity,
        message: message || 'Relato manual',
        location,
    });
    return entries[entries.length - 1] ?? null;
}

/** Return a shallow copy of all captured bug entries for the current session. */
export function getBugEntries() {
    return [...entries];
}

/** Clear all captured bug entries from the in-memory ring buffer. */
export function clearBugEntries() {
    entries = [];
}

/**
 * Flush captured bug entries to the GM-only JournalEntry (`Brumas RPG - Relatorio de Bugs`).
 * Used by both automatic debounced flush and the `exportBugJournal()` macro.
 * @param {{ note?: string, openSheet?: boolean, clearAfter?: boolean, silent?: boolean }} [options]
 */
export async function flushBugEntriesToJournal({
    note = '',
    openSheet = false,
    clearAfter = true,
    silent = false,
} = {}) {
    if (flushing || !globalThis.game?.ready) return null;
    if (!globalThis.game.user?.isGM && !globalThis.game.user?.can?.('JOURNAL_CREATE')) {
        return null;
    }
    const batch = getBugEntries();
    if (silent && batch.length === 0) return null;

    flushing = true;
    try {
        const i18n = globalThis.game.i18n;
        const exportedAt = new Date();
        const { date, time } = formatBugTimestamp(exportedAt);
        const html = formatBugReportHtml(batch, {
            exportedAt,
            foundryVersion: globalThis.game.version ?? '',
            systemVersion: globalThis.game.system?.version ?? '',
            world: globalThis.game.world?.id ?? '',
            note,
        });

        const journalName = i18n.localize('BRUMAS.Bug.journalName');
        const pageName = `${date} ${time} (${batch.length})`;
        const JournalDoc = foundry.documents.JournalEntry;
        let journal = globalThis.game.journal?.find(
            (j) =>
                j.getFlag?.('brumas-rpg', 'role') === JOURNAL_ROLE_FLAG || j.name === journalName
        );

        if (!journal) {
            journal = await JournalDoc.create({
                name: journalName,
                ownership: { default: CONST.DOCUMENT_OWNERSHIP_LEVELS.NONE },
                flags: { 'brumas-rpg': { role: JOURNAL_ROLE_FLAG } },
                pages: [
                    {
                        name: pageName,
                        type: 'text',
                        text: { content: html },
                    },
                ],
            });
        } else {
            await journal.createEmbeddedDocuments('JournalEntryPage', [
                {
                    name: pageName,
                    type: 'text',
                    text: { content: html },
                },
            ]);
        }

        if (clearAfter) {
            // Remove only the flushed count so any errors arriving mid-write are preserved.
            entries = entries.slice(batch.length);
        }

        if (!silent) {
            ui.notifications.info(
                i18n.format('BRUMAS.Bug.exportedNotice', {
                    count: batch.length,
                    journal: journal?.name ?? journalName,
                })
            );
        }
        if (openSheet) {
            journal?.sheet?.render(true);
        }
        return { journal, count: batch.length };
    } finally {
        flushing = false;
    }
}

/** Flush any boot-time errors captured during `init` once Foundry VTT reaches `ready`. */
export function flushPendingBugsOnReady() {
    if (entries.length > 0 && isPrimaryActiveGM()) {
        scheduleAutoFlush();
    }
}

/**
 * Install global error listeners once during `init`.
 * Safe and non-destructive: original `console.error` behavior is preserved.
 */
export function installBugMonitor() {
    if (installed || typeof window === 'undefined') return;
    installed = true;

    window.addEventListener('error', (event) => {
        const err = event.error;
        pushEntry({
            source: 'window.error',
            severity: 'critical',
            message: err?.message ?? event.message ?? 'Uncaught error',
            stack: err?.stack ?? '',
            location: event.filename ? `${event.filename}:${event.lineno}:${event.colno}` : '',
        });
    });

    window.addEventListener('unhandledrejection', (event) => {
        const reason = event.reason;
        const message =
            reason instanceof Error
                ? reason.message
                : typeof reason === 'string'
                  ? reason
                  : JSON.stringify(reason ?? 'Unhandled rejection');
        pushEntry({
            source: 'unhandledrejection',
            severity: 'error',
            message,
            stack: reason instanceof Error ? reason.stack ?? '' : '',
        });
    });

    if (typeof Hooks !== 'undefined') {
        Hooks.on('error', (location, err) => {
            pushEntry({
                source: 'foundry.hook.error',
                severity: 'error',
                message: err?.message ?? String(err ?? 'Foundry hook error'),
                stack: err?.stack ?? '',
                location: String(location ?? ''),
            });
        });
    }

    const originalConsoleError = console.error.bind(console);
    console.error = (...args) => {
        try {
            const firstErr = args.find((a) => a instanceof Error);
            const message = args
                .map((a) => (a instanceof Error ? a.message : typeof a === 'string' ? a : String(a)))
                .join(' ');
            pushEntry({
                source: 'console.error',
                severity: 'error',
                message,
                stack: firstErr?.stack ?? '',
            });
        } catch {
            // Never break console.error itself.
        }
        return originalConsoleError(...args);
    };
}
