import { Hono } from 'hono';
import { generateId, hashPassword, verifyPassword } from '../utils/crypto.js';
import { signToken } from '../utils/jwt.js';
import { serializeUser } from '../utils/serializers.js';
import { formatZodErrors, loginSchema, registerSchema } from '../utils/validators.js';
import { requireAuth } from '../middleware/auth.js';

const authRoutes = new Hono();

authRoutes.post('/register', async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: 'Validation failed', details: formatZodErrors(parsed.error) }, 400);
  }
  const { name, email, password } = parsed.data;
  const db = c.env.DB;

  const existing = await db.prepare('SELECT id FROM users WHERE email = ?').bind(email).first();
  if (existing) {
    return c.json({ error: 'An account with this email already exists' }, 409);
  }

  const id = generateId();
  const now = new Date().toISOString();
  const passwordHash = await hashPassword(password);

  await db
    .prepare(
      'INSERT INTO users (id, name, email, password_hash, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)'
    )
    .bind(id, name, email, passwordHash, now, now)
    .run();

  const user = { id, name, email, created_at: now, updated_at: now };
  const secret = c.env.JWT_SECRET || 'autoflow-dev-secret-change-in-production';
  const token = await signToken(id, secret, c.env.JWT_EXPIRES_IN || '7d');

  return c.json({ token, user: serializeUser(user) }, 201);
});

authRoutes.post('/login', async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: 'Validation failed', details: formatZodErrors(parsed.error) }, 400);
  }
  const { email, password } = parsed.data;
  const row = await c.env.DB.prepare('SELECT * FROM users WHERE email = ?').bind(email).first();
  if (!row) {
    return c.json({ error: 'Invalid email or password' }, 401);
  }
  const match = await verifyPassword(password, row.password_hash);
  if (!match) {
    return c.json({ error: 'Invalid email or password' }, 401);
  }

  const secret = c.env.JWT_SECRET || 'autoflow-dev-secret-change-in-production';
  const token = await signToken(row.id, secret, c.env.JWT_EXPIRES_IN || '7d');
  return c.json({ token, user: serializeUser(row) }, 200);
});

authRoutes.get('/me', requireAuth, async (c) => {
  const userId = c.get('userId');
  const row = await c.env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(userId).first();
  if (!row) {
    return c.json({ error: 'User not found' }, 404);
  }
  return c.json({ user: serializeUser(row) }, 200);
});

export default authRoutes;
