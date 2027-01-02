import { useState, type FormEvent } from 'react';
import {
  getSoundEnabled,
  getVibrationEnabled,
  setSoundEnabled,
  setVibrationEnabled,
} from '../../data/prefs';
import { supabase } from '../../data/supabase';
import { useAuth } from '../auth';

const WEEKDAYS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;

interface SettingsSheetProps {
  onClose: () => void;
}

export function SettingsSheet({ onClose }: SettingsSheetProps) {
  const { user, profile, isDemo, refreshProfile } = useAuth();
  const [timezone, setTimezone] = useState(profile?.timezone ?? 'UTC');
  const [weekStart, setWeekStart] = useState(profile?.week_start ?? 1);
  const [reviewWeekday, setReviewWeekday] = useState(profile?.review_weekday ?? 0);
  const [showOnGlobal, setShowOnGlobal] = useState(profile?.show_on_global ?? true);
  const [sound, setSound] = useState(() => getSoundEnabled());
  const [vibration, setVibration] = useState(() => getVibrationEnabled());
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSave(event: FormEvent) {
    event.preventDefault();
    setSoundEnabled(sound);
    setVibrationEnabled(vibration);

    if (isDemo || !supabase || !user) {
      setNotice('Preferences saved locally.');
      return;
    }

    setBusy(true);
    setError(null);
    setNotice(null);

    const { error: updateError } = await supabase
      .from('profiles')
      .update({
        timezone: timezone.trim() || 'UTC',
        week_start: weekStart,
        review_weekday: reviewWeekday,
        show_on_global: showOnGlobal,
      })
      .eq('user_id', user.id);

    setBusy(false);
    if (updateError) {
      setError('Invalid timezone or could not save settings. Check the timezone name (e.g. Asia/Kolkata).');
      return;
    }
    await refreshProfile();
    setNotice('Settings saved.');
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-sheet-title"
      className="anim-fade-in fixed inset-0 z-50 flex items-end justify-center overflow-y-auto bg-bg/75 backdrop-blur-xs"
      onClick={onClose}
    >
      <form
        onSubmit={(e) => void handleSave(e)}
        onClick={(e) => e.stopPropagation()}
        className="system-panel anim-slide-up max-h-[90dvh] w-full max-w-[480px] space-y-4 overflow-y-auto rounded-b-none border-b-0 p-5"
        style={{ paddingBottom: 'calc(1.25rem + env(safe-area-inset-bottom))' }}
        noValidate
      >
        <div className="flex items-center justify-between gap-2">
          <h2 id="settings-sheet-title" className="m-0 text-lg font-semibold text-text">
            Settings
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="min-h-[44px] min-w-[44px] rounded-[8px] border border-border bg-surface-2 text-sm text-text-muted"
          >
            ✕
          </button>
        </div>

        <label className="block space-y-1 text-sm text-text">
          <span>Timezone (IANA)</span>
          <input
            type="text"
            value={timezone}
            onChange={(e) => setTimezone(e.target.value)}
            placeholder="Asia/Kolkata"
            className="numerals min-h-[44px] w-full rounded-[8px] border border-border bg-surface-2 px-3 text-text"
          />
        </label>

        <div className="grid grid-cols-2 gap-2.5">
          <label className="block space-y-1 text-sm text-text">
            <span>Week starts</span>
            <select
              value={weekStart}
              onChange={(e) => setWeekStart(Number(e.target.value))}
              className="min-h-[44px] w-full rounded-[8px] border border-border bg-surface-2 px-3 text-text"
            >
              <option value={1}>Monday</option>
              <option value={0}>Sunday</option>
            </select>
          </label>
          <label className="block space-y-1 text-sm text-text">
            <span>Review day</span>
            <select
              value={reviewWeekday}
              onChange={(e) => setReviewWeekday(Number(e.target.value))}
              className="min-h-[44px] w-full rounded-[8px] border border-border bg-surface-2 px-3 text-text"
            >
              {WEEKDAYS.map((day, idx) => (
                <option key={day} value={idx}>
                  {day}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="space-y-2 rounded-[8px] border border-border bg-surface-2 p-3">
          <label className="flex min-h-[40px] cursor-pointer items-center justify-between gap-2 text-sm text-text">
            <span>Sound</span>
            <input
              type="checkbox"
              checked={sound}
              onChange={(e) => setSound(e.target.checked)}
              className="h-5 w-5 accent-primary"
            />
          </label>
          <label className="flex min-h-[40px] cursor-pointer items-center justify-between gap-2 text-sm text-text">
            <span>Vibration (Android)</span>
            <input
              type="checkbox"
              checked={vibration}
              onChange={(e) => setVibration(e.target.checked)}
              className="h-5 w-5 accent-primary"
            />
          </label>
          {!isDemo ? (
            <label className="flex min-h-[40px] cursor-pointer items-center justify-between gap-2 text-sm text-text">
              <span>Appear on global leaderboard</span>
              <input
                type="checkbox"
                checked={showOnGlobal}
                onChange={(e) => setShowOnGlobal(e.target.checked)}
                className="h-5 w-5 accent-primary"
              />
            </label>
          ) : null}
        </div>

        {error ? (
          <p role="alert" className="m-0 rounded-[8px] border border-danger/40 bg-surface-2 px-3 py-2 text-sm text-danger">
            {error}
          </p>
        ) : null}
        {notice ? (
          <p role="status" className="m-0 rounded-[8px] border border-success/40 bg-surface-2 px-3 py-2 text-sm text-success">
            {notice}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={busy}
          className="min-h-[44px] w-full rounded-[8px] bg-primary px-4 text-sm font-semibold text-bg disabled:opacity-60"
        >
          {busy ? 'Saving…' : 'Save settings'}
        </button>
      </form>
    </div>
  );
}
