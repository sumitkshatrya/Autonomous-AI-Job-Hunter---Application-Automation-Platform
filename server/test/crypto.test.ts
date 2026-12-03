import { describe, it, expect } from 'vitest';
import { encrypt, decrypt, hashString } from '../src/utils/crypto';
import { config } from '../src/config';

describe('Crypto & Security Utilities', () => {
  it('should encrypt and decrypt sensitive tokens symmetrically using AES-256-GCM', () => {
    const secretToken = 'ya29.a0AfH6SMD_very_secret_oauth_refresh_token_2026';
    const encrypted = encrypt(secretToken);

    expect(encrypted).not.toBe(secretToken);
    expect(encrypted.split(':')).toHaveLength(3); // iv:authTag:encrypted

    const decrypted = decrypt(encrypted);
    expect(decrypted).toBe(secretToken);
  });

  it('should derive valid 32-byte AES-256 key even when ENCRYPTION_KEY is an arbitrary non-hex generated string', () => {
    const original = config.encryptionKey;
    try {
      (config as any).encryptionKey = 'render-generated-base64-like-secret-value-!@#';
      const payload = 'oauth-refresh-token-render';
      const encrypted = encrypt(payload);
      expect(decrypt(encrypted)).toBe(payload);
    } finally {
      (config as any).encryptionKey = original;
    }
  });

  it('should produce identical SHA-256 content hashes for identical job strings', () => {
    const jobA = 'Stripe|Senior Staff Engineer|San Francisco, CA|https://stripe.com/jobs/1';
    const jobB = 'stripe|senior staff engineer|san francisco, ca|https://stripe.com/jobs/1';

    const hashA = hashString(jobA);
    const hashB = hashString(jobB);

    expect(hashA).toBe(hashB);
    expect(hashA).toHaveLength(64); // SHA-256 hex string length
  });
});
