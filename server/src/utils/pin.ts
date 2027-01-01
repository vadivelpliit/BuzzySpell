import crypto from 'crypto';

const PIN_PATTERN = /^\d{4}$/;

export function isValidPin(pin: unknown): pin is string {
  return typeof pin === 'string' && PIN_PATTERN.test(pin);
}

export function hashPin(pin: string, salt = crypto.randomBytes(16).toString('hex')): { salt: string; hash: string } {
  const hash = crypto.scryptSync(pin, salt, 32).toString('hex');
  return { salt, hash };
}

export function verifyPin(pin: string, salt: string | null, hash: string | null): boolean {
  if (!salt || !hash) return false;
  const next = crypto.scryptSync(pin, salt, 32);
  const prev = Buffer.from(hash, 'hex');
  return next.length === prev.length && crypto.timingSafeEqual(next, prev);
}

export function createSessionToken(): string {
  return crypto.randomBytes(32).toString('hex');
}
