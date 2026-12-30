export async function sendEmailAction(env, { to, subject, body }) {
  const from = env.EMAIL_FROM || 'AutoFlow <onboarding@resend.dev>';
  const recipients = String(to || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (recipients.length === 0) {
    throw new Error('Recipient email address is empty after template interpolation.');
  }

  if (!env.RESEND_API_KEY) {
    // Honest sandbox fallback — never pretend real delivery succeeded without a provider key
    return {
      provider: 'sandbox',
      sent: false,
      to: recipients,
      subject,
      note: 'RESEND_API_KEY not configured on Cloudflare Worker. Email logged in sandbox mode only.',
    };
  }

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from,
      to: recipients,
      subject: String(subject || '(no subject)'),
      text: String(body || ''),
    }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.message || data?.error?.message || `Resend HTTP ${res.status}`);
  }

  return {
    provider: 'resend',
    sent: true,
    id: data?.id || null,
    to: recipients,
    subject,
  };
}
