import { Router, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { randomBytes } from 'node:crypto';
import { OAuth2Client } from 'google-auth-library';
import { db } from '../db.js';

export const authRouter = Router();
const isValidEmail = (email: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 254;
const configuredJwtSecret = process.env.JWT_SECRET?.trim();
if (process.env.NODE_ENV === 'production' && (!configuredJwtSecret || configuredJwtSecret.length < 32)) {
  throw new Error('JWT_SECRET must be configured with at least 32 characters in production.');
}
export const JWT_SECRET = configuredJwtSecret || randomBytes(32).toString('hex');
const googleOAuthClient = new OAuth2Client();

export interface AuthRequest extends Request {
  userId?: string;
}

export function authMiddleware(req: AuthRequest, res: Response, next: () => void) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Accès non autorisé : Token manquant.' });
  }

  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as { userId: string };
    req.userId = decoded.userId;
    next();
  } catch {
    return res.status(401).json({ error: 'Session expirée ou invalide. Veuillez vous reconnecter.' });
  }
}

// Inscription (Register)
authRouter.post('/register', async (req: Request, res: Response) => {
  try {
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const { email, password, name, avatar, bio, primary_vehicle } = body;

    if (typeof email !== 'string' || !isValidEmail(email.trim()) ||
        typeof password !== 'string' || password.length < 8 || Buffer.byteLength(password, 'utf8') > 72 ||
        typeof name !== 'string' || !name.trim() || name.trim().length > 60) {
      return res.status(400).json({ error: 'Veuillez renseigner un email, un mot de passe et un nom/pseudo.' });
    }

    const cleanEmail = email.toLowerCase().trim();
    const cleanName = name.trim();
    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(cleanEmail);
    if (existing) {
      return res.status(400).json({ error: 'Un compte existe déjà avec cet email.' });
    }

    const userId = `user_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const passwordHash = await bcrypt.hash(password, 10);
    const now = new Date().toISOString();

    const insertUser = db.prepare(`
      INSERT INTO users (id, email, password_hash, name, avatar, bio, primary_vehicle, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    insertUser.run(
      userId,
      cleanEmail,
      passwordHash,
      cleanName,
      avatar || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=200&q=80',
      bio || 'Passionné d’aventure et de bivouac en Tunisie',
      primary_vehicle || 'car',
      now
    );

    const insertStats = db.prepare(`
      INSERT INTO user_stats (user_id, total_nights, total_steps, total_km, total_elevation, spots_explored, updated_at)
      VALUES (?, 0, 0, 0, 0, 0, ?)
    `);
    insertStats.run(userId, now);

    const token = jwt.sign({ userId }, JWT_SECRET, { expiresIn: '30d' });

    return res.status(201).json({
      token,
      user: {
        id: userId,
        email: cleanEmail,
        name: cleanName,
        avatar: avatar || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=200&q=80',
        bio: bio || 'Passionné d’aventure et de bivouac en Tunisie',
        primaryVehicle: primary_vehicle || 'car',
        createdAt: now,
        stats: {
          totalNights: 0,
          totalSteps: 0,
          totalKm: 0,
          totalElevation: 0,
          spotsExplored: 0
        }
      }
    });
  } catch (error) {
    console.error('Register error:', error);
    return res.status(500).json({ error: 'Erreur lors de la création du compte.' });
  }
});

// Connexion (Login)
authRouter.post('/login', async (req: Request, res: Response) => {
  try {
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const { email, password } = body;

    if (typeof email !== 'string' || !isValidEmail(email.trim()) ||
        typeof password !== 'string' || !password.length || Buffer.byteLength(password, 'utf8') > 72) {
      return res.status(400).json({ error: 'Veuillez saisir votre email et votre mot de passe.' });
    }

    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email.toLowerCase().trim()) as any;
    if (!user) {
      return res.status(400).json({ error: 'Identifiants incorrects. Vérifiez votre email et mot de passe.' });
    }

    const validPassword = await bcrypt.compare(password, user.password_hash);
    if (!validPassword) {
      return res.status(400).json({ error: 'Identifiants incorrects. Vérifiez votre email et mot de passe.' });
    }

    const stats = db.prepare('SELECT * FROM user_stats WHERE user_id = ?').get(user.id) as any;
    const token = jwt.sign({ userId: user.id }, JWT_SECRET, { expiresIn: '30d' });

    return res.json({
      token,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        avatar: user.avatar,
        bio: user.bio,
        primaryVehicle: user.primary_vehicle,
        createdAt: user.created_at,
        stats: {
          totalNights: stats?.total_nights || 0,
          totalSteps: stats?.total_steps || 0,
          totalKm: stats?.total_km || 0,
          totalElevation: stats?.total_elevation || 0,
          spotsExplored: stats?.spots_explored || 0
        }
      }
    });
  } catch (error) {
    console.error('Login error:', error);
    return res.status(500).json({ error: 'Erreur lors de la connexion.' });
  }
});

// Google sign-in: accept only an ID token issued for this app and verified by Google.
authRouter.post('/google', async (req: Request, res: Response) => {
  const googleClientId = process.env.GOOGLE_CLIENT_ID?.trim();
  if (!googleClientId) {
    return res.status(503).json({ error: 'La connexion Google n’est pas encore configurée.' });
  }

  const body = req.body && typeof req.body === 'object' ? req.body as { idToken?: unknown } : {};
  const { idToken } = body;
  if (typeof idToken !== 'string' || idToken.length < 20 || idToken.length > 10000) {
    return res.status(400).json({ error: 'Jeton Google manquant ou invalide.' });
  }

  let googleUser: {
    sub: string;
    email?: string;
    email_verified?: boolean;
    name?: string;
    picture?: string;
  } | undefined;
  try {
    const ticket = await googleOAuthClient.verifyIdToken({ idToken, audience: googleClientId });
    googleUser = ticket.getPayload();
  } catch (error) {
    console.warn('Google ID token verification failed:', error);
    return res.status(401).json({ error: 'Le jeton Google est invalide ou expiré.' });
  }
  if (!googleUser?.sub || !googleUser.email || googleUser.email_verified !== true) {
    return res.status(401).json({ error: 'Le compte Google n’a pas pu être vérifié.' });
  }

  try {
    const email = googleUser.email.toLowerCase().trim();
    let user = db.prepare('SELECT * FROM users WHERE email = ?').get(email) as any;
    const now = new Date().toISOString();
    if (!user) {
      const userId = `user_google_${randomBytes(12).toString('hex')}`;
      const randomPasswordHash = await bcrypt.hash(randomBytes(32).toString('hex'), 10);
      const createGoogleUser = db.transaction(() => {
        db.prepare(`
          INSERT INTO users (id, email, password_hash, name, avatar, bio, primary_vehicle, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
          userId,
          email,
          randomPasswordHash,
          googleUser.name?.trim().slice(0, 60) || email.split('@')[0],
          googleUser.picture || null,
          'Campeur et explorateur Google',
          'car',
          now
        );
        db.prepare(`
          INSERT INTO user_stats (user_id, total_nights, total_steps, total_km, total_elevation, spots_explored, updated_at)
          VALUES (?, 0, 0, 0, 0, 0, ?)
        `).run(userId, now);
      });
      createGoogleUser();
      user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as any;
    }

    const stats = db.prepare('SELECT * FROM user_stats WHERE user_id = ?').get(user.id) as any;
    const token = jwt.sign({ userId: user.id }, JWT_SECRET, { expiresIn: '30d' });
    return res.json({
      token,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        avatar: user.avatar,
        bio: user.bio,
        primaryVehicle: user.primary_vehicle,
        createdAt: user.created_at,
        stats: {
          totalNights: stats?.total_nights || 0,
          totalSteps: stats?.total_steps || 0,
          totalKm: stats?.total_km || 0,
          totalElevation: stats?.total_elevation || 0,
          spotsExplored: stats?.spots_explored || 0
        }
      }
    });
  } catch (error) {
    console.error('Google sign-in failed:', error);
    return res.status(500).json({ error: 'Erreur lors de la connexion Google.' });
  }
});

// Profil courant (Me)
authRouter.get('/me', authMiddleware, (req: AuthRequest, res: Response) => {
  try {
    const user = db.prepare('SELECT id, email, name, avatar, bio, primary_vehicle, created_at FROM users WHERE id = ?').get(req.userId) as any;
    if (!user) {
      return res.status(404).json({ error: 'Utilisateur non trouvé.' });
    }

    const stats = db.prepare('SELECT * FROM user_stats WHERE user_id = ?').get(user.id) as any;

    return res.json({
      id: user.id,
      email: user.email,
      name: user.name,
      avatar: user.avatar,
      bio: user.bio,
      primaryVehicle: user.primary_vehicle,
      createdAt: user.created_at,
      stats: {
        totalNights: stats?.total_nights || 0,
        totalSteps: stats?.total_steps || 0,
        totalKm: stats?.total_km || 0,
        totalElevation: stats?.total_elevation || 0,
        spotsExplored: stats?.spots_explored || 0
      }
    });
  } catch (error) {
    console.error('Me error:', error);
    return res.status(500).json({ error: 'Erreur lors de la récupération du profil.' });
  }
});

authRouter.delete('/me', authMiddleware, (req: AuthRequest, res: Response) => {
  try {
    const removeAccount = db.transaction((userId: string) => {
      db.prepare('DELETE FROM custom_spots WHERE user_id = ?').run(userId);
      db.prepare('DELETE FROM user_favorites WHERE user_id = ?').run(userId);
      db.prepare('DELETE FROM user_logs WHERE user_id = ?').run(userId);
      db.prepare('DELETE FROM user_stats WHERE user_id = ?').run(userId);
      return db.prepare('DELETE FROM users WHERE id = ?').run(userId);
    });
    const result = removeAccount(req.userId!);
    if (!result.changes) return res.status(404).json({ error: 'Compte introuvable.' });
    return res.json({ success: true });
  } catch (error) {
    console.error('Account deletion failed:', error);
    return res.status(500).json({ error: 'La suppression du compte a échoué.' });
  }
});
