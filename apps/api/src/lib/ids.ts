import { randomBytes } from 'node:crypto';

const ALPHABET = 'abcdefghijkmnpqrstuvwxyz23456789'; // unambiguous, URL-safe
/** Cryptographically secure, non-sequential token (default 20 chars ≈ 100 bits). */
export function secureToken(length = 20): string {
  const bytes = randomBytes(length);
  let out = '';
  for (let i = 0; i < length; i++) out += ALPHABET[bytes[i]! % ALPHABET.length];
  return out;
}
export function sessionToken(): string {
  return randomBytes(32).toString('base64url');
}
