import crypto from 'crypto';

const getEncryptionKey = () => {
  const secret =
    process.env.GITHUB_TOKEN_SECRET ||
    process.env.JWT_SECRET ||
    'devsync-default-encryption-secret-change-in-prod';
  return crypto.createHash('sha256').update(String(secret)).digest();
};

const getStateSecret = () => {
  return (
    process.env.GITHUB_STATE_SECRET ||
    process.env.JWT_SECRET ||
    'devsync-oauth-state-secret-change-in-prod'
  );
};

/**
 * Encrypts sensitive OAuth access tokens using AES-256-GCM.
 * Format: iv:authTag:ciphertext (hex)
 */
export const encryptToken = (plainText) => {
  if (!plainText) return '';
  const iv = crypto.randomBytes(12);
  const key = getEncryptionKey();
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  let encrypted = cipher.update(String(plainText), 'utf8', 'hex');
  encrypted += cipher.final('hex');
  const authTag = cipher.getAuthTag().toString('hex');
  return `${iv.toString('hex')}:${authTag}:${encrypted}`;
};

/**
 * Decrypts AES-256-GCM encrypted token stored at rest.
 */
export const decryptToken = (encryptedPayload) => {
  if (!encryptedPayload || !String(encryptedPayload).includes(':')) return '';
  const parts = String(encryptedPayload).split(':');
  if (parts.length !== 3) {
    throw new Error('Malformed encrypted token payload');
  }
  const [ivHex, authTagHex, cipherHex] = parts;
  const key = getEncryptionKey();
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(ivHex, 'hex'));
  decipher.setAuthTag(Buffer.from(authTagHex, 'hex'));
  let decrypted = decipher.update(cipherHex, 'hex', 'utf8');
  decrypted += decipher.final('utf8');
  return decrypted;
};

/**
 * Creates a signed, expiring OAuth CSRF state parameter.
 */
export const createOAuthState = (payload) => {
  const data = Buffer.from(
    JSON.stringify({ ...payload, ts: Date.now(), nonce: crypto.randomBytes(8).toString('hex') })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', getStateSecret()).update(data).digest('base64url');
  return `${data}.${sig}`;
};

/**
 * Verifies signed OAuth CSRF state (max age 15 minutes).
 */
export const verifyOAuthState = (stateString, maxAgeMs = 15 * 60 * 1000) => {
  if (!stateString || !String(stateString).includes('.')) {
    return null;
  }
  const [data, sig] = String(stateString).split('.');
  if (!data || !sig) return null;

  const expectedSig = crypto.createHmac('sha256', getStateSecret()).update(data).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(data, 'base64url').toString('utf8'));
    if (!parsed.ts || Date.now() - parsed.ts > maxAgeMs) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
};

/**
 * Verifies GitHub X-Hub-Signature-256 webhook signature using constant-time compare.
 */
export const verifyWebhookSignature = (rawBody, signatureHeader, secret) => {
  if (!secret || !signatureHeader || !rawBody) return false;
  if (!String(signatureHeader).startsWith('sha256=')) return false;

  const expected = `sha256=${crypto
    .createHmac('sha256', secret)
    .update(rawBody)
    .digest('hex')}`;

  const sigBuf = Buffer.from(String(signatureHeader));
  const expectedBuf = Buffer.from(expected);
  if (sigBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(sigBuf, expectedBuf);
};
