import { Hono } from 'hono';
import { generateWorkflowFromPrompt } from '../services/aiService.js';
import { aiGenerateWorkflowSchema, formatZodErrors } from '../utils/validators.js';
import { requireAuth } from '../middleware/auth.js';

const aiRoutes = new Hono();
aiRoutes.use('*', requireAuth);

aiRoutes.get('/status', (c) => {
  return c.json({
    configured: Boolean(c.env.GEMINI_API_KEY),
    model: c.env.GEMINI_MODEL || 'gemini-flash-lite-latest',
  });
});

aiRoutes.post('/generate-workflow', async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = aiGenerateWorkflowSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: 'Validation failed', details: formatZodErrors(parsed.error) }, 400);
  }
  const draft = await generateWorkflowFromPrompt(c.env, parsed.data.prompt);
  return c.json({ draft }, 200);
});

export default aiRoutes;
