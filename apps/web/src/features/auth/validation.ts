export const NICKNAME_PATTERN = /^[A-Za-z0-9_]{3,20}$/;
export const MIN_PASSWORD_LENGTH = 12;

export function validateEmail(email: string): string | null {
  const trimmed = email.trim();
  if (!trimmed || !trimmed.includes('@') || !trimmed.includes('.')) {
    return 'Enter a valid email address.';
  }
  return null;
}

export function validatePassword(password: string): string | null {
  if (password.length < MIN_PASSWORD_LENGTH) {
    return `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`;
  }
  return null;
}

export function validateNickname(nickname: string): string | null {
  const trimmed = nickname.trim();
  if (!NICKNAME_PATTERN.test(trimmed)) {
    return 'Use 3 to 20 letters, digits, or underscores.';
  }
  return null;
}

export function detectTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}
