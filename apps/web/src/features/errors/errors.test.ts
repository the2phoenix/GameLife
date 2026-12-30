import { describe, expect, it } from 'vitest';
import { getHttpErrorCopy } from './errorCopy';

describe('error copy mapping', () => {
  it('returns plain-language copy without raw status codes for common errors', () => {
    const statuses = [400, 401, 403, 404, 408, 429, 500, 502, 503, 504, null] as const;

    for (const status of statuses) {
      const copy = getHttpErrorCopy(status);
      expect(copy.badge.length).toBeGreaterThan(0);
      expect(copy.title.length).toBeGreaterThan(0);
      expect(copy.message.length).toBeGreaterThan(0);
      expect(copy.primaryLabel.length).toBeGreaterThan(0);
      if (status !== null) {
        expect(copy.title).not.toContain(String(status));
        expect(copy.message).not.toContain(String(status));
      }
    }
  });

  it('uses primary tone for 404, warning for transient/auth states, and danger for 403/500', () => {
    expect(getHttpErrorCopy(404).tone).toBe('primary');
    expect(getHttpErrorCopy(401).tone).toBe('warning');
    expect(getHttpErrorCopy(429).tone).toBe('warning');
    expect(getHttpErrorCopy(503).tone).toBe('warning');
    expect(getHttpErrorCopy(403).tone).toBe('danger');
    expect(getHttpErrorCopy(500).tone).toBe('danger');
  });
});
