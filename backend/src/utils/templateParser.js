/**
 * Safely retrieves a nested value from an object using dot notation.
 * Supports array indices like items.0.name.
 */
function getNestedValue(obj, path) {
  if (!obj || typeof obj !== 'object' || !path) return undefined;
  const segments = path.split('.').map((s) => s.trim()).filter(Boolean);
  let current = obj;
  for (const segment of segments) {
    if (current === null || current === undefined) return undefined;
    if (Object.prototype.hasOwnProperty.call(current, segment)) {
      current = current[segment];
    } else if (Array.isArray(current) && /^\d+$/.test(segment)) {
      current = current[Number(segment)];
    } else {
      return undefined;
    }
  }
  return current;
}

/**
 * Replaces {{trigger.payload.path}} (and any path inside context) tokens in a string.
 * Missing paths resolve safely to "".
 * Objects/arrays are JSON-stringified when substituted inside a string.
 */
export function interpolateString(template, context) {
  if (typeof template !== 'string') return template;
  return template.replace(/\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}/g, (_match, rawPath) => {
    const value = getNestedValue(context, rawPath);
    if (value === undefined || value === null) return '';
    if (typeof value === 'object') {
      try {
        return JSON.stringify(value);
      } catch {
        return '';
      }
    }
    return String(value);
  });
}

/**
 * Recursively interpolates strings in objects and arrays.
 */
export function interpolateValue(value, context) {
  if (typeof value === 'string') {
    return interpolateString(value, context);
  }
  if (Array.isArray(value)) {
    return value.map((item) => interpolateValue(item, context));
  }
  if (value && typeof value === 'object') {
    const out = {};
    for (const [key, val] of Object.entries(value)) {
      out[key] = interpolateValue(val, context);
    }
    return out;
  }
  return value;
}
