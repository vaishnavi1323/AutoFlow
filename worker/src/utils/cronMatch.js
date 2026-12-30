function matchesField(field, value, min, max) {
  if (!field || field === '*') return true;
  const parts = field.split(',');
  for (const raw of parts) {
    const part = raw.trim();
    if (!part) continue;
    if (part.includes('/')) {
      const [base, stepStr] = part.split('/');
      const step = parseInt(stepStr, 10);
      if (!step || step <= 0) continue;
      if (base === '*') {
        if ((value - min) % step === 0) return true;
      } else if (base.includes('-')) {
        const [s, e] = base.split('-').map(Number);
        if (value >= s && value <= e && (value - s) % step === 0) return true;
      } else {
        const start = Number(base);
        if (value >= start && (value - start) % step === 0) return true;
      }
      continue;
    }
    if (part.includes('-')) {
      const [s, e] = part.split('-').map(Number);
      if (value >= s && value <= e && s >= min && e <= max) return true;
      continue;
    }
    const num = Number(part);
    if (!Number.isNaN(num) && num === value) return true;
  }
  return false;
}

export function cronMatchesDate(cronExpression, date = new Date()) {
  if (!cronExpression || typeof cronExpression !== 'string') return false;
  const fields = cronExpression.trim().split(/\s+/).filter(Boolean);
  // Support 5-field (m h dom mon dow) and ignore leading seconds on 6-field
  const f = fields.length === 6 ? fields.slice(1) : fields;
  if (f.length !== 5) return false;

  const [minF, hourF, domF, monF, dowF] = f;
  return (
    matchesField(minF, date.getUTCMinutes(), 0, 59) &&
    matchesField(hourF, date.getUTCHours(), 0, 23) &&
    matchesField(domF, date.getUTCDate(), 1, 31) &&
    matchesField(monF, date.getUTCMonth() + 1, 1, 12) &&
    matchesField(dowF, date.getUTCDay(), 0, 7)
  );
}
