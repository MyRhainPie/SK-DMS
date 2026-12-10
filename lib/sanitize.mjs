const BLOCKED_TAGS_RE =
  /<\s*(script|style|iframe|object|embed|applet|form|input|textarea|button|select|option|link|meta|base|svg|math)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi;
const BLOCKED_SELF_CLOSING_RE =
  /<\s*(script|style|iframe|object|embed|applet|form|input|textarea|button|select|option|link|meta|base|svg|math)[^>]*\/?>/gi;
const EVENT_ATTR_RE = /\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi;
const UNSAFE_PROTOCOL_RE =
  /\s+(href|src|action|formaction|xlink:href)\s*=\s*(?:"\s*(?:javascript|vbscript|data):[^"]*"|'\s*(?:javascript|vbscript|data):[^']*'|\s*(?:javascript|vbscript|data):[^\s>]*)/gi;
const STYLE_EXPRESSION_RE = /expression\s*\(|javascript\s*:|url\s*\(\s*['"]?\s*(?:javascript|data):/gi;

export function sanitizeStudioHtml(html, maxLength = 250000) {
  if (typeof html !== 'string') return '';
  let clean = html.slice(0, maxLength);
  clean = clean.replace(BLOCKED_TAGS_RE, '');
  clean = clean.replace(BLOCKED_SELF_CLOSING_RE, '');
  clean = clean.replace(EVENT_ATTR_RE, '');
  clean = clean.replace(UNSAFE_PROTOCOL_RE, '');
  clean = clean.replace(STYLE_EXPRESSION_RE, '');
  return clean.trim();
}

export function sanitizePlainText(value, maxLength = 500) {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim()
    .slice(0, maxLength);
}

export function sanitizeUsername(value) {
  return sanitizePlainText(value, 48).toLowerCase().replace(/[^a-z0-9._-]/g, '');
}
