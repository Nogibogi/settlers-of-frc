import 'dotenv/config';
import express from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import cors from 'cors';
import { fileURLToPath } from 'url';
import { Server } from 'socket.io';
import type { ClientToServerEvents, ServerToClientEvents } from '@settlers-frc/shared';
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
  io.to(roomCode).emit('room_state', state);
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
    socket.emit('room_state', result.state);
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
    socket.emit('room_state', result.state);
    cb?.({ ok: true });
  });

  socket.on('leave_room', () => {
    rooms.handleLeave(socket.id);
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
