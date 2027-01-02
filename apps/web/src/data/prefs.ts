const SOUND_KEY = 'gamelife:pref-sound';
const VIBRATION_KEY = 'gamelife:pref-vibration';

export function getSoundEnabled(): boolean {
  try {
    return window.localStorage.getItem(SOUND_KEY) === '1';
  } catch {
    return false; // off by default (GM-11)
  }
}

export function setSoundEnabled(enabled: boolean): void {
  try {
    window.localStorage.setItem(SOUND_KEY, enabled ? '1' : '0');
  } catch {
    // ignore
  }
}

export function getVibrationEnabled(): boolean {
  try {
    const stored = window.localStorage.getItem(VIBRATION_KEY);
    return stored === null ? true : stored === '1'; // on by default (GM-11)
  } catch {
    return true;
  }
}

export function setVibrationEnabled(enabled: boolean): void {
  try {
    window.localStorage.setItem(VIBRATION_KEY, enabled ? '1' : '0');
  } catch {
    // ignore
  }
}

export function triggerHaptic(pattern: number | number[] = 18): void {
  if (!getVibrationEnabled()) return;
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    navigator.vibrate(pattern);
  }
}
