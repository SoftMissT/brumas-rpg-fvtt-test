import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { isContentAllowedOnStream } from '../scripts/portal/transmissao.mjs';
import { resolveActorForDiscordUser } from '../scripts/portal/voz.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

test('OBS/Spectator stream mode blocks entries without obsVisible: true', () => {
    assert.equal(isContentAllowedOnStream({ obsVisible: false }, { isStream: true }), false);
    assert.equal(isContentAllowedOnStream({ obsVisible: true }, { isStream: true }), true);
    assert.equal(isContentAllowedOnStream({ obsVisible: false }, { isStream: false }), true);
});

test('Discord voice resolves linked actor and never stores bot token in Foundry settings (CARDINAL)', () => {
    const map = { '111222333': 'actor-kaelen' };
    assert.equal(resolveActorForDiscordUser(map, '111222333'), 'actor-kaelen');
    assert.equal(resolveActorForDiscordUser(map, '999'), null);

    const vozSrc = readFileSync(join(ROOT, 'scripts/portal/voz.mjs'), 'utf8');
    assert.doesNotMatch(vozSrc, /DISCORD_BOT_TOKEN|botToken|discordToken/i);
});
