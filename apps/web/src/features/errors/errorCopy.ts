import type { ErrorTone } from '../../ui/components/ErrorView';

export interface ErrorCopy {
  badge: string;
  title: string;
  message: string;
  tone: ErrorTone;
  primaryLabel: string;
}

export function getHttpErrorCopy(status: number | null): ErrorCopy {
  switch (status) {
    case 400:
      return {
        badge: 'Invalid request',
        title: "That didn't go through",
        message: 'Check what you entered and try once more.',
        tone: 'warning',
        primaryLabel: 'Try again',
      };
    case 401:
      return {
        badge: 'Sign in needed',
        title: 'Your session ended',
        message: 'Sign in again to keep your data synced across devices.',
        tone: 'warning',
        primaryLabel: 'Go to Today',
      };
    case 403:
      return {
        badge: 'Access blocked',
        title: "You can't open this",
        message: 'This area is private or needs your two-factor code first.',
        tone: 'danger',
        primaryLabel: 'Go to Today',
      };
    case 404:
      return {
        badge: 'Not found',
        title: "This page isn't here",
        message: 'The link may be old, mistyped, or moved. Head back to Today to keep logging.',
        tone: 'primary',
        primaryLabel: 'Go to Today',
      };
    case 408:
      return {
        badge: 'Timed out',
        title: 'That took too long',
        message: 'Your connection seems slow right now. Nothing saved on your device is lost.',
        tone: 'warning',
        primaryLabel: 'Try again',
      };
    case 429:
      return {
        badge: 'Slow down',
        title: 'Too many requests',
        message: 'Wait a minute, then try again. Your local logs are safe.',
        tone: 'warning',
        primaryLabel: 'Try again',
      };
    case 502:
    case 503:
    case 504:
      return {
        badge: 'Unavailable',
        title: 'Service is taking a breather',
        message: 'Gamelife could not reach the server. You can keep working offline and sync later.',
        tone: 'warning',
        primaryLabel: 'Try again',
      };
    case 500:
    default:
      return {
        badge: 'Something broke',
        title: 'Something went wrong',
        message: 'An unexpected problem stopped this screen from loading. Your saved data is safe.',
        tone: 'danger',
        primaryLabel: 'Try again',
      };
  }
}
