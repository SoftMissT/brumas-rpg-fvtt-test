/**
 * Pure bug/error telemetry, CARDINAL secret redaction, stack pipeline parser and
 * XSS-safe Journal HTML formatter (zero Foundry globals; 100% unit-testable).
 */
import { escapeHtml } from '../catalog/build.mjs';
export const MAX_BUG_ENTRIES = 200;
const MAX_MESSAGE_LEN = 800;
const MAX_STACK_LEN = 3000;
/**
 * Redact secrets, tokens, passwords, query auth params and local OS usernames
 * before storing or writing into a Foundry Journal (CARDINAL AppSec rule).
 * @param {unknown} raw
 * @param {number} [maxLen=MAX_MESSAGE_LEN]
 * @returns {string}
 */
export function sanitizeBugText(raw, maxLen = MAX_MESSAGE_LEN) {
    let text = String(raw ?? '');
    // Bearer / JWT / Authorization headers
    text = text.replace(/Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi, 'Bearer [REDACTED]');
    // Key-value secrets in strings or URLs (token, api_key, apikey, password, secret, auth)
    text = text.replace(
        /\b(api[_-]?key|password|passwd|secret|access[_-]?token|refresh[_-]?token|token|auth)\s*([=:])\s*([^\s&'",;]+)/gi,
        '$1$2[REDACTED]'
    );
    // OS user home paths (Windows & Unix)
    text = text.replace(/([A-Za-z]:\\Users\\)[^\\/\s]+/g, '$1[REDACTED]');
    text = text.replace(/(\/(?:home|Users)\/)[^/\s]+/g, '$1[REDACTED]');
    if (text.length > maxLen) {
        text = `${text.slice(0, maxLen)}...[truncated]`;
    }
    return text;
}
/**
 * Parse a JS stack trace into an ordered error pipeline array.
 * @param {string} stack
 * @returns {Array<{ step: number, fn: string, location: string }>}
 */
export function parseErrorPipeline(stack = '') {
    const clean = sanitizeBugText(stack, MAX_STACK_LEN);
    const lines = clean
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter((line) => line.startsWith('at ') || /:\d+:\d+/.test(line));
    const frames = [];
    for (const line of lines) {
        if (frames.length >= 20) break;
        const match =
            line.match(/^at\s+(.+?)\s+\((.+)\)$/) ||
            line.match(/^at\s+(.+)$/) ||
            line.match(/^([^@]*)@(.+)$/);
        if (match) {
            const fn = match.length === 3 ? (match[1] || '<anonymous>').trim() : '<anonymous>';
            const location = (match.length === 3 ? match[2] : match[1]).trim();
            frames.push({
                step: frames.length + 1,
                fn,
                location,
            });
        }
    }
    return frames;
}
/**
 * Format a Date (or timestamp) into local date (`YYYY-MM-DD`) and time (`HH:mm:ss`).
 * @param {Date|number|string} [when]
 */
export function formatBugTimestamp(when = new Date()) {
    const d = when instanceof Date ? when : new Date(when);
    const valid = Number.isNaN(d.getTime()) ? new Date() : d;
    const pad = (n) => String(n).padStart(2, '0');
    const date = `${valid.getFullYear()}-${pad(valid.getMonth() + 1)}-${pad(valid.getDate())}`;
    const time = `${pad(valid.getHours())}:${pad(valid.getMinutes())}:${pad(valid.getSeconds())}`;
    return {
        iso: valid.toISOString(),
        date,
        time,
    };
}
/**
 * Build a normalized, sanitized bug entry ready for the in-memory ring buffer.
 * @param {object} params
 */
export function createBugEntry({
    source = 'manual',
    severity = 'error',
    message = '',
    stack = '',
    location = '',
    context = {},
    when = new Date(),
} = {}) {
    const { iso, date, time } = formatBugTimestamp(when);
    const safeMessage = sanitizeBugText(message || 'Erro sem mensagem', MAX_MESSAGE_LEN);
    const safeStack = sanitizeBugText(stack || '', MAX_STACK_LEN);
    const safeLocation = sanitizeBugText(location || '', 260);
    const pipeline = parseErrorPipeline(safeStack);
    if (pipeline.length === 0 && safeLocation) {
        pipeline.push({
            step: 1,
            fn: source,
            location: safeLocation,
        });
    }
    return {
        timestamp: iso,
        date,
        time,
        source: String(source),
        severity: ['critical', 'error', 'warning', 'info'].includes(severity) ? severity : 'error',
        message: safeMessage,
        location: safeLocation,
        pipeline,
        stack: safeStack,
        context: {
            foundryVersion: sanitizeBugText(context.foundryVersion ?? '', 40),
            systemVersion: sanitizeBugText(context.systemVersion ?? '', 40),
            world: sanitizeBugText(context.world ?? '', 80),
            userRole: sanitizeBugText(context.userRole ?? '', 40),
        },
    };
}
/**
 * Append an entry to a bounded ring buffer (pure, returns new array capped at MAX_BUG_ENTRIES).
 * @param {readonly object[]} list
 * @param {object} entry
 * @param {number} [limit=MAX_BUG_ENTRIES]
 */
export function appendBugEntry(list = [], entry, limit = MAX_BUG_ENTRIES) {
    const next = [...list, entry];
    if (next.length <= limit) return next;
    return next.slice(next.length - limit);
}
/**
 * Render an XSS-safe HTML Journal page with date, time, summary and error pipeline per entry.
 * @param {readonly object[]} entries
 * @param {{ exportedAt?: Date, foundryVersion?: string, systemVersion?: string, world?: string, note?: string }} meta
 */
export function formatBugReportHtml(entries = [], meta = {}) {
    const { date, time } = formatBugTimestamp(meta.exportedAt ?? new Date());
    const foundryV = escapeHtml(sanitizeBugText(meta.foundryVersion ?? 'N/A', 40));
    const systemV = escapeHtml(sanitizeBugText(meta.systemVersion ?? 'N/A', 40));
    const world = escapeHtml(sanitizeBugText(meta.world ?? 'N/A', 80));
    const note = meta.note ? escapeHtml(sanitizeBugText(meta.note, MAX_MESSAGE_LEN)) : '';
    const header = `
      <section class="brumas-bug-report">
        <h2>Relatorio de Bugs: ${escapeHtml(date)} ${escapeHtml(time)}</h2>
        <p><strong>Foundry VTT:</strong> ${foundryV} | <strong>Brumas RPG:</strong> ${systemV} | <strong>Mundo:</strong> ${world} | <strong>Total:</strong> ${entries.length}</p>
        ${note ? `<p><strong>Observacao do Operador:</strong> ${note}</p>` : ''}
    `;
    if (entries.length === 0) {
        return `${header}<p>Nenhum erro registrado nesta sessao.</p></section>`;
    }
    const rows = entries
        .map((entry, idx) => {
            const pipelineHtml = entry.pipeline?.length
                ? `<ol>${entry.pipeline
                      .map(
                          (frame) =>
                              `<li><code>${escapeHtml(frame.fn)}</code> em <code>${escapeHtml(frame.location)}</code></li>`
                      )
                      .join('')}</ol>`
                : '<p>Sem stack trace disponivel.</p>';
            return `
              <details open>
                <summary><strong>#${idx + 1}</strong> [${escapeHtml(entry.date)} ${escapeHtml(entry.time)}] <code>${escapeHtml(entry.source)}</code> (${escapeHtml(entry.severity)}): ${escapeHtml(entry.message)}</summary>
                <p><strong>Pipeline de erro:</strong></p>
                ${pipelineHtml}
                ${entry.stack ? `<pre><code>${escapeHtml(entry.stack)}</code></pre>` : ''}
              </details>
            `;
        })
        .join('\n');
    return `${header}<hr>${rows}</section>`;
}
