import { describe, expect, it } from 'vitest';
import {
  NATIVE_APP_ID,
  NATIVE_AUTH_CALLBACK,
  extractAuthCode,
  getAuthRedirectUrl,
  shouldUseServiceWorker,
} from './platform';

describe('platform branching helpers', () => {
  it('disables service worker only in mobile builds', () => {
    expect(shouldUseServiceWorker(false)).toBe(true);
    expect(shouldUseServiceWorker(true)).toBe(false);
  });

  it('selects the custom scheme callback on native and origin on web', () => {
    expect(NATIVE_APP_ID).toBe('dev.arnesh.gamelife');
    expect(NATIVE_AUTH_CALLBACK).toBe('dev.arnesh.gamelife://auth-callback');
    expect(getAuthRedirectUrl(true, 'https://gamelife.thephoenixoff.workers.dev')).toBe(
      'dev.arnesh.gamelife://auth-callback',
    );
    expect(getAuthRedirectUrl(false, 'https://gamelife.thephoenixoff.workers.dev')).toBe(
      'https://gamelife.thephoenixoff.workers.dev',
    );
  });

  it('extracts PKCE auth code only from valid dev.arnesh.gamelife auth callbacks', () => {
    expect(extractAuthCode('dev.arnesh.gamelife://auth-callback?code=abc123')).toBe('abc123');
    expect(extractAuthCode('dev.arnesh.gamelife://auth-callback?code=xyz&state=s')).toBe('xyz');
    expect(extractAuthCode('dev.arnesh.gamelife://auth-callback?error=access_denied')).toBeNull();
    expect(extractAuthCode('dev.arnesh.gamelife://auth-callback')).toBeNull();
    expect(extractAuthCode('dev.arnesh.gamelife://other?code=abc123')).toBeNull();
    expect(extractAuthCode('https://example.com/auth-callback?code=abc123')).toBeNull();
    expect(extractAuthCode('not a url')).toBeNull();
  });
});
