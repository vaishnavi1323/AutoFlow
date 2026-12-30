import { verifyToken } from '../utils/jwt.js';

export async function requireAuth(c, next) {
  const header = c.req.header('Authorization') || '';
  if (!header.startsWith('Bearer ')) {
    return c.json({ error: 'Authentication required' }, 401);
  }
  const token = header.slice(7).trim();
  if (!token) {
    return c.json({ error: 'Authentication required' }, 401);
  }
  try {
    const secret = c.env.JWT_SECRET || 'autoflow-dev-secret-change-in-production';
    const payload = await verifyToken(token, secret);
    if (!payload?.sub) {
      return c.json({ error: 'Invalid token' }, 401);
    }
    c.set('userId', String(payload.sub));
    return await next();
  } catch {
    return c.json({ error: 'Invalid or expired token' }, 401);
  }
}
