import { supabase } from '../../data/supabase';
import {
  normalizeInviteCode,
  sanitizeFriendProgress,
  type CircleMember,
  type FriendProgress,
} from './circleHelpers';

export async function fetchMyCircle(): Promise<CircleMember[]> {
  if (!supabase) return [];
  const { data, error } = await supabase.rpc('my_circle');
  if (error) {
    throw new Error('Could not load friends right now.');
  }
  return (data ?? []) as CircleMember[];
}

export async function createInviteCode(): Promise<string> {
  if (!supabase) {
    throw new Error('Sign in to create an invite code.');
  }
  const { data, error } = await supabase.rpc('create_invite');
  if (error || typeof data !== 'string') {
    throw new Error(
      error?.message?.toLowerCase().includes('rate limit')
        ? 'Daily invite limit reached. Try again tomorrow.'
        : 'Could not create an invite code.',
    );
  }
  return data;
}

export async function redeemInviteCode(code: string): Promise<string> {
  if (!supabase) {
    throw new Error('Sign in to redeem an invite code.');
  }
  const clean = normalizeInviteCode(code);
  if (clean.length !== 10) {
    return 'invalid';
  }
  const { data, error } = await supabase.rpc('redeem_invite', { p_code: clean });
  if (error) {
    throw new Error(
      error.message.toLowerCase().includes('rate limit')
        ? 'Too many attempts. Wait an hour and try again.'
        : 'Could not redeem that code.',
    );
  }
  return typeof data === 'string' ? data : 'invalid';
}

export async function respondFriendRequest(requestId: string, accept: boolean): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.rpc('respond_friend_request', {
    p_request: requestId,
    p_accept: accept,
  });
  if (error) {
    throw new Error('Could not update that request.');
  }
}

export async function removeFriend(otherId: string): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.rpc('remove_friend', { p_other: otherId });
  if (error) {
    throw new Error('Could not remove friend.');
  }
}

export async function blockUser(otherId: string): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.rpc('block_user', { p_other: otherId });
  if (error) {
    throw new Error('Could not block user.');
  }
}

export async function fetchFriendProgress(friendId: string): Promise<FriendProgress> {
  if (!supabase) {
    throw new Error('Sign in to view friend progress.');
  }
  const { data, error } = await supabase.rpc('get_friend_progress', { p_friend: friendId });
  const parsed = sanitizeFriendProgress(data);
  if (error || !parsed) {
    throw new Error('Could not load friend progress.');
  }
  return parsed;
}
