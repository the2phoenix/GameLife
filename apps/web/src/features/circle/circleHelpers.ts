export interface CircleMember {
  friendship_id: string;
  other_id: string;
  nickname: string;
  status: 'pending' | 'accepted';
  incoming: boolean;
  level: number | null;
  rank_letter: string | null;
  streak: number | null;
}

export interface FriendAxis {
  name: string;
  color: number;
  icon: string;
  score: number;
}

export interface FriendProgress {
  nickname: string;
  level: number;
  rank: string;
  streak: number;
  best_streak: number;
  axes: FriendAxis[];
  achievements: string[];
}

export function formatInviteCode(raw: string): string {
  const clean = normalizeInviteCode(raw);
  if (clean.length === 10) {
    return `${clean.slice(0, 5)}-${clean.slice(5)}`;
  }
  return clean;
}

export function normalizeInviteCode(raw: string): string {
  return raw.replace(/[^A-Fa-f0-9]/g, '').toUpperCase().slice(0, 10);
}

/**
 * Strictly picks only the allowed public-to-friend aggregate fields (SC-05).
 */
export function sanitizeFriendProgress(raw: unknown): FriendProgress | null {
  if (!raw || typeof raw !== 'object') {
    return null;
  }
  const obj = raw as Record<string, unknown>;
  const axesRaw = Array.isArray(obj.axes) ? obj.axes : [];
  const achievementsRaw = Array.isArray(obj.achievements) ? obj.achievements : [];

  return {
    nickname: String(obj.nickname ?? ''),
    level: Number(obj.level ?? 1),
    rank: String(obj.rank ?? 'E'),
    streak: Number(obj.streak ?? 0),
    best_streak: Number(obj.best_streak ?? 0),
    axes: axesRaw
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
      .map((item) => ({
        name: String(item.name ?? ''),
        color: Number(item.color ?? 0),
        icon: String(item.icon ?? 'star'),
        score: Number(item.score ?? 0),
      })),
    achievements: achievementsRaw.filter((key): key is string => typeof key === 'string'),
  };
}

export function redeemMessageForStatus(status: string): { text: string; tone: 'success' | 'warning' | 'danger' } {
  switch (status) {
    case 'requested':
      return { text: 'Friend request sent! Waiting for them to accept.', tone: 'success' };
    case 'self':
      return { text: "That's your own invite code.", tone: 'warning' };
    case 'invalid':
    default:
      return { text: 'That code is invalid, expired, or already used.', tone: 'danger' };
  }
}
