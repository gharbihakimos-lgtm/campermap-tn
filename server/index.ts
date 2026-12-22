import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { authMiddleware, authRouter, type AuthRequest } from './routes/auth.js';
import { userRouter } from './routes/user.js';
import { db } from './db.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3001;

app.set('trust proxy', 1);

const allowedOrigins = new Set([
  'https://campermap.tn',
  'https://www.campermap.tn',
  'https://campermap-tn.onrender.com',
  'capacitor://localhost',
  'https://localhost',
  'http://localhost:5173'
]);
app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.has(origin)) return callback(null, true);
    return callback(new Error('Origin not allowed by CORS'));
  }
}));
app.use(express.json({ limit: '1mb' }));

const authAttempts = new Map<string, { count: number; resetAt: number }>();
const authRateLimit = (req: express.Request, res: express.Response, next: express.NextFunction) => {
  const now = Date.now();
  const key = req.ip || req.socket.remoteAddress || 'unknown';
  const current = authAttempts.get(key);
  if (!current || current.resetAt <= now) {
    authAttempts.set(key, { count: 1, resetAt: now + 15 * 60 * 1000 });
    return next();
  }
  if (current.count >= 10) {
    return res.status(429).json({ error: 'Trop de tentatives. Réessayez dans quelques minutes.' });
  }
  current.count += 1;
  if (authAttempts.size > 10000) {
    for (const [attemptKey, attempt] of authAttempts) {
      if (attempt.resetAt <= now) authAttempts.delete(attemptKey);
    }
  }
  return next();
};
app.use('/api/auth/login', authRateLimit);
app.use('/api/auth/register', authRateLimit);
app.use('/api/auth/google', authRateLimit);

// Healthcheck endpoint
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'CamperMapTN API', timestamp: new Date().toISOString() });
});

// Mount Routes
app.use('/api/auth', authRouter);
app.use('/api/user', userRouter);

// Synchronize custom spots endpoint
app.get('/api/spots', (_req, res) => {
  try {
    const rows = db.prepare('SELECT data_json FROM custom_spots ORDER BY created_at DESC').all() as { data_json: string }[];
    const spots = rows.map(r => JSON.parse(r.data_json));
    res.json(spots);
  } catch (error) {
    console.error('Spots fetch error:', error);
    res.status(500).json({ error: 'Erreur lors de la récupération des spots.' });
  }
});

app.post('/api/spots', authMiddleware, (req: AuthRequest, res) => {
  try {
    const spot = req.body as Record<string, unknown>;
    if (!spot || typeof spot.id !== 'string' || !spot.id.trim() || spot.id.length > 100 ||
        typeof spot.name !== 'string' || !spot.name.trim() || spot.name.length > 160) {
      return res.status(400).json({ error: 'Données de spot invalides.' });
    }
    const owner = db.prepare('SELECT name FROM users WHERE id = ?').get(req.userId) as { name: string } | undefined;
    if (!owner) return res.status(401).json({ error: 'Session invalide. Veuillez vous reconnecter.' });

    const safeSpot = { ...spot, author: owner.name };
    const insert = db.prepare(`
      INSERT INTO custom_spots (id, user_id, data_json, created_at) VALUES (?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        data_json = excluded.data_json,
        created_at = excluded.created_at
      WHERE custom_spots.user_id = excluded.user_id
    `);
    const result = insert.run(spot.id, req.userId, JSON.stringify(safeSpot), new Date().toISOString());
    if (result.changes === 0) return res.status(409).json({ error: 'Ce spot existe déjà et ne vous appartient pas.' });
    res.status(201).json({ success: true, spot: safeSpot });
  } catch (error) {
    console.error('Spot save error:', error);
    res.status(500).json({ error: 'Erreur lors de la sauvegarde du spot.' });
  }
});

// Serve frontend static build in production
const distPath = path.join(__dirname, '../dist');
app.get('/delete-account', (_req, res) => {
  res.type('html').send(`<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Suppression de compte CamperMap TN</title><body style="font:16px system-ui;max-width:680px;margin:3rem auto;padding:0 1rem;color:#292524"><h1>Suppression de compte CamperMap TN</h1><p>Si vous pouvez vous connecter, ouvrez les réglages de l’application et choisissez « Supprimer mon compte ».</p><p>Si vous ne pouvez pas vous connecter, envoyez une demande depuis l’adresse e-mail associée au compte à <a href="mailto:contactcampermaptn@gmail.com?subject=Suppression%20de%20compte%20CamperMap%20TN">contactcampermaptn@gmail.com</a>. Indiquez l’adresse e-mail du compte à supprimer. Nous vérifierons la demande et supprimerons le compte et les données associées.</p></body></html>`);
});
if (fs.existsSync(distPath)) {
  app.use(express.static(distPath));
  app.use((_req, res) => {
    res.sendFile(path.join(distPath, 'index.html'));
  });
}



app.listen(PORT, () => {
  console.log(`🏕️ CamperMap TN Backend API listening on port ${PORT}`);
});
