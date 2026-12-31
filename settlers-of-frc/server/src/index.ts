import 'dotenv/config';
import express from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import cors from 'cors';
import { fileURLToPath } from 'url';
import { Server } from 'socket.io';
import { viewFor, type ClientToServerEvents, type ServerToClientEvents } from '@settlers-frc/shared';
import { RoomManager } from './roomManager.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT ?? 3001);
const CORS_ORIGIN = process.env.CORS_ORIGIN ?? '*';
const DISCORD_CLIENT_ID = process.env.DISCORD_CLIENT_ID ?? '';
const DISCORD_CLIENT_SECRET = process.env.DISCORD_CLIENT_SECRET ?? '';

const app = express();
app.use(
  cors({
    origin: CORS_ORIGIN === '*' ? true : CORS_ORIGIN.split(',').map((s) => s.trim()),
    credentials: true,
  })
);
app.use(express.json());

const httpServer = http.createServer(app);
const io = new Server<ClientToServerEvents, ServerToClientEvents>(httpServer, {
  cors: {
    origin: CORS_ORIGIN === '*' ? true : CORS_ORIGIN.split(',').map((s) => s.trim()),
    credentials: true,
  },
  pingInterval: 10000,
  pingTimeout: 20000,
});

const rooms = new RoomManager((roomCode, state, sound) => {
  // Each socket gets its own view so that other players' cards stay hidden.
  for (const socketId of io.sockets.adapter.rooms.get(roomCode) ?? []) {
    const playerId = rooms.getPlayerId(roomCode, socketId);
    if (playerId) io.to(socketId).emit('room_state', viewFor(state, playerId));
  }
  if (sound) io.to(roomCode).emit('sound_event', sound);
});

// Health Check endpoint (used by Docker / hosting platforms)
app.get('/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'settlers-of-frc-server',
    rooms: rooms.getRoomCount(),
    discordConfigured: Boolean(DISCORD_CLIENT_ID && DISCORD_CLIENT_SECRET),
    uptimeSeconds: Math.round(process.uptime()),
  });
});

// Discord Embedded App SDK OAuth2 code-to-token exchange
app.post('/api/token', async (req, res) => {
  const { code } = req.body as { code?: string };
  if (!code) {
    res.status(400).json({ error: 'Missing OAuth code' });
    return;
  }
  if (!DISCORD_CLIENT_ID || !DISCORD_CLIENT_SECRET) {
    res.status(503).json({ error: 'Discord OAuth credentials are not configured on server' });
    return;
  }

  try {
    const response = await fetch('https://discord.com/api/oauth2/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: DISCORD_CLIENT_ID,
        client_secret: DISCORD_CLIENT_SECRET,
        grant_type: 'authorization_code',
        code,
      }),
    });
    const data = (await response.json()) as { access_token?: string; [key: string]: unknown };
    if (!response.ok) {
      res.status(response.status).json(data);
      return;
    }
    res.json({ access_token: data.access_token });
  } catch (err) {
    res.status(500).json({ error: 'Failed to exchange Discord token' });
  }
});


// Legal pages required for Discord App Verification
app.get('/terms', (_req, res) => {
  res.type('html').send(`<!doctype html>
<html lang="en">
<head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>Terms of Service — Settlers of FRC</title>
<style>body{font-family:system-ui,-apple-system,sans-serif;background:#0e1726;color:#e2e8f0;max-width:740px;margin:48px auto;padding:0 20px;line-height:1.65}h1{color:#fbbf24}h2{color:#93c5fd;margin-top:24px}a{color:#60a5fa}</style>
</head><body>
<h1>Terms of Service — Settlers of FRC</h1>
<p>Last updated: December 2026</p>
<h2>1. Free Open-Source Game</h2>
<p>Settlers of FRC is a free, fan-made, open-source multiplayer board game Discord Activity. All game modes, expansions, and maps are provided free of charge with no warranties of any kind.</p>
<h2>2. Acceptable Use</h2>
<p>By using this Activity, you agree to follow Discord's Terms of Service and Community Guidelines, refrain from abusing the multiplayer server, and treat other players respectfully.</p>
<h2>3. Availability</h2>
<p>The service is provided "as is" and may experience temporary downtime or resets. Game room state is stored temporarily in memory and is not guaranteed to persist after server restarts.</p>
<p><a href="/">Back to Settlers of FRC</a></p>
</body></html>`);
});

app.get('/privacy', (_req, res) => {
  res.type('html').send(`<!doctype html>
<html lang="en">
<head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>Privacy Policy — Settlers of FRC</title>
<style>body{font-family:system-ui,-apple-system,sans-serif;background:#0e1726;color:#e2e8f0;max-width:740px;margin:48px auto;padding:0 20px;line-height:1.65}h1{color:#fbbf24}h2{color:#93c5fd;margin-top:24px}a{color:#60a5fa}</style>
</head><body>
<h1>Privacy Policy — Settlers of FRC</h1>
<p>Last updated: December 2026</p>
<h2>1. Data We Use</h2>
<p>When launched as a Discord Activity, Settlers of FRC only accesses your basic Discord display name and avatar (via the standard <code>identify</code> scope) to show your seat inside the game room.</p>
<h2>2. Data Storage & Retention</h2>
<p>Game rooms, player names, and match logs exist only temporarily in server memory while the room is active and are automatically deleted after inactivity. We do not sell, share, or permanently store personal data, messages, or emails.</p>
<h2>3. Local Preferences</h2>
<p>Your browser stores only non-sensitive UI preferences (language, sound mute/volume, and temporary room reconnect token) in localStorage.</p>
<p><a href="/">Back to Settlers of FRC</a></p>
</body></html>`);
});

// Serve built client static files in production
const clientDistPath = path.resolve(__dirname, '../../client/dist');
if (fs.existsSync(clientDistPath)) {
  app.use(express.static(clientDistPath));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(clientDistPath, 'index.html'));
  });
}

io.on('connection', (socket) => {
  socket.on('create_room', (payload, cb) => {
    const result = rooms.createRoom(
      socket.id,
      payload.playerName,
      payload.avatar,
      payload.config,
      payload.solo
    );
    socket.join(result.roomCode);
    socket.emit('session_assigned', {
      playerId: result.playerId,
      reconnectToken: result.reconnectToken,
      roomCode: result.roomCode,
    });
    socket.emit('room_state', viewFor(result.state, result.playerId));
    cb?.({ ok: true, roomCode: result.roomCode });
  });

  socket.on('join_room', (payload, cb) => {
    const result = rooms.joinRoom(
      socket.id,
      payload.roomCode,
      payload.playerName,
      payload.avatar,
      payload.reconnectToken
    );
    if (!result.ok) {
      socket.emit('error_toast', result.error);
      cb?.({ ok: false, error: result.error });
      return;
    }
    socket.join(result.roomCode);
    socket.emit('session_assigned', {
      playerId: result.playerId,
      reconnectToken: result.reconnectToken,
      roomCode: result.roomCode,
    });
    socket.emit('room_state', viewFor(result.state, result.playerId));
    cb?.({ ok: true });
  });

  socket.on('leave_room', () => {
    const joined = [...socket.rooms].filter((r) => r !== socket.id);
    rooms.handleLeave(socket.id);
    for (const r of joined) socket.leave(r);
  });

  socket.on('game_action', (action, cb) => {
    const res = rooms.handleAction(socket.id, action);
    if (!res.ok && res.error) {
      socket.emit('error_toast', res.error);
    }
    cb?.(res);
  });

  socket.on('disconnect', () => {
    rooms.handleDisconnect(socket.id);
  });
});

httpServer.listen(PORT, () => {
  console.log(`[Settlers of FRC] Server listening on http://localhost:${PORT}`);
  console.log(`[Settlers of FRC] Health check: http://localhost:${PORT}/health`);
});
