/**
 * Extract / repair Claude vision JSON that is truncated, fenced, or lightly malformed.
 */

export class VisionJsonError extends Error {
  constructor(
    public readonly code: 'VISION_JSON_PARSE' | 'VISION_TRUNCATED' | 'VISION_EMPTY',
    message?: string
  ) {
    super(message ?? code);
    this.name = 'VisionJsonError';
  }
}

/** Strip markdown fences and trim. */
export function stripJsonFences(text: string): string {
  let s = text.trim();
  if (s.startsWith('```')) {
    s = s.replace(/^```(?:json|JSON)?\s*\n?/, '');
    s = s.replace(/\n?```\s*$/, '');
  }
  return s.trim();
}

/**
 * Extract the outermost `{...}` span using brace depth, respecting JSON strings.
 * Returns null if no object start is found.
 */
export function extractJsonObject(text: string): string | null {
  const s = stripJsonFences(text);
  const start = s.indexOf('{');
  if (start < 0) return null;

  let depth = 0;
  let inString = false;
  let escape = false;

  for (let i = start; i < s.length; i++) {
    const ch = s[i];
    if (inString) {
      if (escape) {
        escape = false;
      } else if (ch === '\\') {
        escape = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }
    if (ch === '"') {
      inString = true;
      continue;
    }
    if (ch === '{') depth++;
    else if (ch === '}') {
      depth--;
      if (depth === 0) return s.slice(start, i + 1);
    }
  }

  // Truncated — return from `{` to end for repair
  return s.slice(start);
}

/** Remove trailing commas before } or ]. */
export function stripTrailingCommas(json: string): string {
  return json.replace(/,\s*([}\]])/g, '$1');
}

/**
 * Close truncated JSON by ending an open string and balancing braces/brackets.
 * Best-effort — may drop the last incomplete property.
 */
export function closeTruncatedJson(raw: string): string {
  let s = raw.trim();

  // Drop a trailing incomplete key/value fragment after the last complete comma-separated item
  // when we're clearly mid-token (no closing quote / brace).
  const lastComplete = findLastCompleteValueEnd(s);
  if (lastComplete > 0 && lastComplete < s.length - 1) {
    s = s.slice(0, lastComplete);
  }

  // Close open string
  let inString = false;
  let escape = false;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (inString) {
      if (escape) escape = false;
      else if (ch === '\\') escape = true;
      else if (ch === '"') inString = false;
    } else if (ch === '"') {
      inString = true;
    }
  }
  if (inString) s += '"';

  s = stripTrailingCommas(s);

  // Balance brackets
  const stack: string[] = [];
  inString = false;
  escape = false;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (inString) {
      if (escape) escape = false;
      else if (ch === '\\') escape = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') {
      inString = true;
      continue;
    }
    if (ch === '{' || ch === '[') stack.push(ch);
    else if (ch === '}' || ch === ']') stack.pop();
  }
  while (stack.length) {
    const open = stack.pop();
    s += open === '{' ? '}' : ']';
  }

  return stripTrailingCommas(s);
}

/** Index after the last complete top-level value (before a dangling incomplete tail). */
function findLastCompleteValueEnd(s: string): number {
  let depth = 0;
  let inString = false;
  let escape = false;
  let lastGood = -1;

  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (inString) {
      if (escape) escape = false;
      else if (ch === '\\') escape = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') {
      inString = true;
      continue;
    }
    if (ch === '{' || ch === '[') depth++;
    else if (ch === '}' || ch === ']') {
      depth--;
      if (depth >= 1) lastGood = i + 1; // end of a nested complete value
      if (depth === 0) return i + 1;
    } else if (ch === ',' && depth === 1) {
      lastGood = i; // keep comma position; caller may slice before incomplete next key
    }
  }

  // If truncated mid-object, trim after last complete property (at lastGood comma → drop trailing incomplete)
  if (lastGood > 0 && depth > 0) {
    // If lastGood points at `,`, keep content before it
    if (s[lastGood] === ',') return lastGood;
    return lastGood;
  }
  return -1;
}

export function tryParseJson(text: string): unknown {
  return JSON.parse(text);
}

/**
 * Parse vision model output into a plain object.
 * Tries: direct extract → trailing-comma fix → truncate-close.
 */
export function parseVisionJsonObject(text: string): Record<string, unknown> {
  const extracted = extractJsonObject(text);
  if (!extracted) throw new VisionJsonError('VISION_EMPTY', 'No JSON object in vision response');

  const attempts = [
    extracted,
    stripTrailingCommas(extracted),
    closeTruncatedJson(extracted),
    closeTruncatedJson(stripTrailingCommas(extracted)),
  ];

  let lastErr: unknown;
  for (const candidate of attempts) {
    try {
      const parsed = tryParseJson(candidate);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
    } catch (e) {
      lastErr = e;
    }
  }

  const msg = lastErr instanceof Error ? lastErr.message : String(lastErr);
  const truncated = !extracted.trimEnd().endsWith('}') || /position \d+/i.test(msg);
  throw new VisionJsonError(
    truncated ? 'VISION_TRUNCATED' : 'VISION_JSON_PARSE',
    msg
  );
}
