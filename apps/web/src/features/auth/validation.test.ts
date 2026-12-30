import { describe, expect, it } from 'vitest';
import { validateEmail, validateNickname, validatePassword } from './validation';

describe('auth validation helpers', () => {
  it('enforces minimum password length of 12', () => {
    expect(validatePassword('short')).toContain('12');
    expect(validatePassword('12345678901')).toContain('12');
    expect(validatePassword('correct-horse-1')).toBeNull();
  });

  it('enforces nickname format ^[A-Za-z0-9_]{3,20}$', () => {
    expect(validateNickname('ab')).not.toBeNull();
    expect(validateNickname('iron-arnesh')).not.toBeNull();
    expect(validateNickname('a'.repeat(21))).not.toBeNull();
    expect(validateNickname('<script>')).not.toBeNull();
    expect(validateNickname('iron_arnesh')).toBeNull();
    expect(validateNickname('User_123')).toBeNull();
  });

  it('validates basic email shape', () => {
    expect(validateEmail('')).not.toBeNull();
    expect(validateEmail('notanemail')).not.toBeNull();
    expect(validateEmail('user@example.com')).toBeNull();
  });
});
