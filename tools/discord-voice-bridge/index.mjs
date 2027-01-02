/**
 * Brumas RPG — Local Discord Voice Bridge (DAVE-compatible via @discordjs/voice + @snazzah/davey).
 * Reads DISCORD_BOT_TOKEN and DISCORD_CHANNEL_ID from environment variables only (never sent to Foundry).
 * Broadcasts `{ type: 'speaking', discordUserId, speaking }` over ws://127.0.0.1:4789 to the GM client.
 */
import { Client, GatewayIntentBits } from 'discord.js';
import { joinVoiceChannel, VoiceConnectionStatus } from '@discordjs/voice';
import { WebSocketServer } from 'ws';

const TOKEN = process.env.DISCORD_BOT_TOKEN;
const CHANNEL_ID = process.env.DISCORD_CHANNEL_ID;
const PORT = Number(process.env.BRUMAS_VOICE_PORT || 4789);

if (!TOKEN) {
    console.error('Defina DISCORD_BOT_TOKEN no ambiente antes de iniciar a ponte.');
    process.exit(1);
}

const wss = new WebSocketServer({ host: '127.0.0.1', port: PORT });
const broadcast = (payload) => {
    const raw = JSON.stringify(payload);
    for (const client of wss.clients) {
        if (client.readyState === 1) client.send(raw);
    }
};

const discord = new Client({
    intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildVoiceStates],
});

discord.once('ready', async () => {
    console.log(`Discord Bridge conectado como ${discord.user.tag} | WS em ws://127.0.0.1:${PORT}`);
    if (!CHANNEL_ID) return;
    const channel = await discord.channels.fetch(CHANNEL_ID);
    if (!channel?.isVoiceBased?.()) {
        console.warn('DISCORD_CHANNEL_ID não é um canal de voz/palco.');
        return;
    }
    const conn = joinVoiceChannel({
        channelId: channel.id,
        guildId: channel.guild.id,
        adapterCreator: channel.guild.voiceAdapterCreator,
        selfDeaf: false,
        selfMute: true,
    });
    conn.on(VoiceConnectionStatus.Ready, () => {
        console.log(`Monitorando canal de voz: ${channel.name}`);
        conn.receiver.speaking.on('start', (userId) => {
            broadcast({ type: 'speaking', discordUserId: userId, speaking: true });
        });
        conn.receiver.speaking.on('end', (userId) => {
            broadcast({ type: 'speaking', discordUserId: userId, speaking: false });
        });
    });
});

discord.login(TOKEN);
