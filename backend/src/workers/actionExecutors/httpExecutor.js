import axios from 'axios';
import { interpolateString, interpolateValue } from '../../utils/templateParser.js';
import { validateOutboundUrl } from '../../utils/urlValidator.js';

/**
 * Executes an HTTP_REQUEST action step.
 * - Interpolates {{trigger.payload.*}} tokens
 * - Validates outbound URL against SSRF rules
 * - Throws on HTTP status >= 400 so BullMQ retries with exponential backoff
 */
export async function executeHttpRequest(config, context) {
  const url = interpolateString(config.url || '', context).trim();
  const method = (config.method || 'POST').toUpperCase();
  const timeoutMs = Math.min(Math.max(Number(config.timeoutMs) || 5000, 500), 15000);
  const headers = interpolateValue(config.headers || {}, context);

  let data;
  let interpolatedBody = '';
  if (method !== 'GET' && config.bodyTemplate !== undefined && config.bodyTemplate !== '') {
    interpolatedBody = interpolateString(String(config.bodyTemplate), context);
    try {
      data = JSON.parse(interpolatedBody);
      if (!Object.keys(headers).some((k) => k.toLowerCase() === 'content-type')) {
        headers['Content-Type'] = 'application/json';
      }
    } catch {
      data = interpolatedBody;
    }
  }

  const resolvedInput = {
    method,
    url,
    headers,
    body: data !== undefined ? data : null,
    timeoutMs,
  };

  // SSRF validation
  await validateOutboundUrl(url);

  try {
    const response = await axios.request({
      url,
      method,
      headers,
      data,
      timeout: timeoutMs,
      validateStatus: () => true, // handle >= 400 explicitly with detailed error
    });

    const responseSnippet =
      typeof response.data === 'string'
        ? response.data.slice(0, 1000)
        : response.data;

    if (response.status >= 400) {
      const errorBody =
        typeof response.data === 'string'
          ? response.data.slice(0, 300)
          : JSON.stringify(response.data).slice(0, 300);
      const err = new Error(
        `HTTP ${response.status} ${response.statusText || ''} from ${method} ${url}: ${errorBody}`.trim()
      );
      err.resolvedInput = resolvedInput;
      err.output = { status: response.status, statusText: response.statusText, data: responseSnippet };
      throw err;
    }

    return {
      resolvedInput,
      output: {
        status: response.status,
        statusText: response.statusText,
        data: responseSnippet,
      },
    };
  } catch (err) {
    if (!err.resolvedInput) {
      err.resolvedInput = resolvedInput;
    }
    throw err;
  }
}
