const iterations = 310000;
const encoder = new TextEncoder();
const hex = bytes => [...bytes].map(b => b.toString(16).padStart(2,'0')).join('');

export function browserRandomBytes(size) {
  const bytes = crypto.getRandomValues(new Uint8Array(size));
  return { toString(format) {
    if (format === 'hex') return hex(bytes);
    const value = btoa(String.fromCharCode(...bytes));
    return format === 'base64url' ? value.replaceAll('+','-').replaceAll('/','_').replaceAll('=','') : value;
  } };
}

async function derive(password, salt, count) {
  if (!globalThis.crypto?.subtle) throw new Error('Open the site over HTTPS or localhost to use password-protected browser storage.');
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name:'PBKDF2', salt:encoder.encode(salt), iterations:count, hash:'SHA-256' }, key, 256);
  return hex(new Uint8Array(bits));
}

export async function passwordCredentials(password) {
  const salt = browserRandomBytes(16).toString('hex');
  return { salt, passwordHash:await derive(password, salt, iterations), passwordAlgorithm:'PBKDF2-SHA-256', passwordIterations:iterations };
}

export async function verifyPassword(password, user) {
  if (!user || user.passwordAlgorithm !== 'PBKDF2-SHA-256') return false;
  if (!Number.isInteger(user.passwordIterations) || user.passwordIterations < 100000 || user.passwordIterations > 1000000) return false;
  return await derive(String(password || ''), user.salt, user.passwordIterations) === user.passwordHash;
}

export const validPassword = password => typeof password === 'string' && password.length >= 8 && password.length <= 128 && /[a-z]/.test(password) && /[A-Z]/.test(password) && /\d/.test(password);
