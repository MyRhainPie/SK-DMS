import crypto from 'node:crypto';

const TOKEN_TTL_SECONDS = 8 * 60 * 60; // 8 hours
const SCRYPT_KEYLEN = 64;

const FALLBACK_SECRET = crypto.randomBytes(32).toString('hex');

function getSigningSecret() {
  const envSecret = process.env.SESSION_SECRET;
  if (envSecret && envSecret.trim().length >= 16) {
    return envSecret.trim();
  }
  return FALLBACK_SECRET;
}

function base64UrlEncode(input) {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function base64UrlDecode(str) {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  return Buffer.from(padded + '='.repeat(padLen), 'base64').toString('utf8');
}

export function hashPassword(password) {
  if (typeof password !== 'string' || password.length < 8) {
    throw new Error('Password must be at least 8 characters long');
  }
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, SCRYPT_KEYLEN).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password, storedHash) {
  if (typeof password !== 'string' || typeof storedHash !== 'string') return false;
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  try {
    const derived = crypto.scryptSync(password, salt, SCRYPT_KEYLEN);
    const expected = Buffer.from(expectedHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function signToken(user, ttlSeconds = TOKEN_TTL_SECONDS) {
  const now = Math.floor(Date.now() / 1000);
  const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payloadObj = {
    sub: user.user_id,
    username: user.username,
    role: user.role,
    jti: crypto.randomUUID(),
    iat: now,
    exp: now + ttlSeconds,
  };
  const payload = base64UrlEncode(JSON.stringify(payloadObj));
  const data = `${header}.${payload}`;
  const sig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(data)
    .digest('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
  return { token: `${data}.${sig}`, jti: payloadObj.jti, exp: payloadObj.exp };
}

export function verifyToken(token, revokedTokens) {
  if (typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [header, payload, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(`${header}.${payload}`)
    .digest('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const decoded = JSON.parse(base64UrlDecode(payload));
    const now = Math.floor(Date.now() / 1000);
    if (!decoded || typeof decoded.sub !== 'string' || typeof decoded.exp !== 'number') {
      return null;
    }
    if (decoded.exp <= now) return null;
    if (revokedTokens && decoded.jti && revokedTokens.has(decoded.jti)) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

export function toPublicUser(user) {
  if (!user) return null;
  return {
    user_id: user.user_id,
    full_name: user.full_name,
    username: user.username,
    role: user.role,
    title: user.title,
    email: user.email,
    account_status: user.account_status,
    created_at: user.created_at,
  };
}

export function createAuthMiddleware(store) {
  function requireAuth(req, res, next) {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Authentication required', code: 'UNAUTHORIZED' });
    }
    const token = authHeader.slice(7).trim();
    const claims = verifyToken(token, store.revokedTokens);
    if (!claims) {
      return res.status(401).json({ error: 'Session expired or invalid', code: 'INVALID_TOKEN' });
    }
    const user = store.users.find((u) => u.user_id === claims.sub);
    if (!user || user.account_status !== 'Active') {
      return res.status(401).json({ error: 'Account unavailable or suspended', code: 'ACCOUNT_INACTIVE' });
    }
    req.user = toPublicUser(user);
    req.tokenJti = claims.jti;
    return next();
  }

  function requireRole(...allowedRoles) {
    return (req, res, next) => {
      if (!req.user) {
        return res.status(401).json({ error: 'Authentication required', code: 'UNAUTHORIZED' });
      }
      if (!allowedRoles.includes(req.user.role)) {
        return res.status(403).json({
          error: 'You do not have permission to access this resource',
          code: 'FORBIDDEN',
          required_roles: allowedRoles,
          current_role: req.user.role,
        });
      }
      return next();
    };
  }

  return { requireAuth, requireRole };
}
