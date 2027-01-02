# Brumas RPG — Ponte Local de Voz Discord (com suporte a DAVE)

Por segurança (CARDINAL), o token do bot **nunca** é salvo no Foundry nem enviado aos jogadores.

## Como rodar
```powershell
cd tools/discord-voice-bridge
npm install
$env:DISCORD_BOT_TOKEN="SEU_TOKEN_AQUI"
$env:DISCORD_CHANNEL_ID="ID_DO_CANAL_DE_VOZ"
npm start
```

Depois, no Foundry (como Narrador), execute `game.brumas.portal.openDiscordVoice()` para vincular os **Discord User IDs** aos personagens e conectar em `ws://127.0.0.1:4789`.
