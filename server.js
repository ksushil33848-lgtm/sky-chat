import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';

const BLOCKED_FILES = new Set([
  '/server.js',
  '/package.json',
  '/package-lock.json',
  '/metadata.json',
  '/index-backup.html',
  '/README.md',
]);

app.disable('x-powered-by');

// Room photo relay: photo turant room ke users ko bheji jati hai, kahin save nahi hoti
const photoRooms = new Map();

app.get('/api/photo/:room', (req, res) => {
  const { room } = req.params;
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    'X-Accel-Buffering': 'no',
  });
  res.write(': connected\n\n');
  if (!photoRooms.has(room)) photoRooms.set(room, new Set());
  photoRooms.get(room).add(res);
  const ping = setInterval(() => res.write(': ping\n\n'), 25000);
  req.on('close', () => {
    clearInterval(ping);
    const clients = photoRooms.get(room);
    if (!clients) return;
    clients.delete(res);
    if (!clients.size) photoRooms.delete(room);
  });
});

app.post('/api/photo/:room', express.json({ limit: '200kb' }), (req, res) => {
  const img = String(req.body?.img || '');
  if (!/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(img)) return res.sendStatus(400);
  const name = String(req.body?.name || 'User').replace(/[<>"'&\\\r\n]/g, '').slice(0, 40) || 'User';
  const event = `data: ${JSON.stringify({ name, img })}\n\n`;
  for (const client of photoRooms.get(req.params.room) || []) client.write(event);
  res.sendStatus(204);
});

app.use((req, res, next) => {
  const reqPath = req.path;
  if (
    reqPath.startsWith('/node_modules') ||
    reqPath.startsWith('/.') ||
    BLOCKED_FILES.has(reqPath)
  ) {
    return res.status(404).send('Not found');
  }
  next();
});

app.use(express.static(__dirname, {
  dotfiles: 'ignore',
  index: 'index.html',
  etag: false,
  lastModified: false,
  setHeaders: (res, filePath) => {
    if (filePath.endsWith('.html')) {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
    }
  }
}));

app.use((req, res, next) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return next();
  }
  if (path.extname(req.path)) {
    return res.status(404).send('Not found');
  }
  res.sendFile(path.join(__dirname, 'index.html'));
});

app.listen(PORT, HOST, () => {
  console.log(`SKY CHAT server running at http://${HOST}:${PORT}`);
});
