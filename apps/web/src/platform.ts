import { Capacitor } from '@capacitor/core';
import { StatusBar, Style } from '@capacitor/status-bar';

export const NATIVE_APP_ID = 'dev.arnesh.gamelife';
export const NATIVE_AUTH_CALLBACK = `${NATIVE_APP_ID}://auth-callback`;

export function shouldUseServiceWorker(mobileBuild: boolean): boolean {
  return !mobileBuild;
}

export function isMobileBuild(): boolean {
  return import.meta.env.VITE_MOBILE === '1';
}

export function isNativePlatform(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

export function getAuthRedirectUrl(native: boolean, webOrigin: string): string {
  return native ? NATIVE_AUTH_CALLBACK : webOrigin;
}

/**
 * Extracts the PKCE authorization code from a dev.arnesh.gamelife://auth-callback URL.
 * Returns null if the URL is not our auth callback or does not carry a code.
 */
export function extractAuthCode(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== `${NATIVE_APP_ID}:`) {
      return null;
    }
    const host = parsed.host || parsed.pathname.replace(/^\/+/, '').split('/')[0];
    if (host !== 'auth-callback' || parsed.searchParams.has('error')) {
      return null;
    }
    const code = parsed.searchParams.get('code');
    return code && code.length > 0 ? code : null;
  } catch {
    return null;
  }
}

export function getBuildInfo(): { hash: string; builtAt: string } {
  const hash = typeof __BUILD_HASH__ === 'string' && __BUILD_HASH__ ? __BUILD_HASH__ : 'dev';
  const builtAt = typeof __BUILD_TIME__ === 'string' && __BUILD_TIME__ ? __BUILD_TIME__ : '';
  return { hash, builtAt };
}

export async function initNativeStatusBar(): Promise<void> {
  if (!isNativePlatform()) {
    return;
  }
  try {
    await StatusBar.setOverlaysWebView({ overlay: false });
    await StatusBar.setStyle({ style: Style.Dark });
    await StatusBar.setBackgroundColor({ color: '#05070D' });
  } catch {
    // Best-effort on older WebViews / emulators.
  }
}
