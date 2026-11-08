import { useState } from 'react';
import { Cake, KeyRound, Loader2, Mail, RefreshCw, Ruler, Scale, Sparkles, TriangleAlert, Utensils } from 'lucide-react';
import AccountRow from '@/components/profile/AccountRow';
import BirthdayDialog from '@/components/profile/BirthdayDialog';
import DeleteAccountDialog from '@/components/profile/DeleteAccountDialog';
import HeightDialog from '@/components/profile/HeightDialog';
import EmailDialog from '@/components/profile/EmailDialog';
import MealTimesDialog from '@/components/profile/MealTimesDialog';
import PasswordDialog from '@/components/profile/PasswordDialog';
import WeightDialog from '@/components/profile/WeightDialog';
import SignOutButton from '@/components/SignOutButton';
import { useAccountProfile } from '@/hooks/useAccountProfile';
import { describeBirthday } from '@/lib/birthday';
import { formatHeight } from '@/lib/height';
import { describeMealTimes } from '@/lib/mealTimes';
import type { MealTimes } from '@/types';

type OpenDialog = 'birthday' | 'height' | 'weight' | 'meals' | 'email' | 'password' | 'delete' | null;

interface ProfileViewProps {
  access: { isPremium: boolean; loadState: 'loading' | 'ready' | 'error' };
  onUpgrade: () => void;
}

export default function ProfileView({ access, onUpgrade }: ProfileViewProps) {
  const { profile, email, loadState, errorMessage, refresh } = useAccountProfile();
  const [dialog, setDialog] = useState<OpenDialog>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const birthDate = profile?.birth_date ?? null;
  const height = profile?.height_in ?? null;
  const weight = profile?.weight_lbs ?? null;
  const mealTimes: MealTimes = {
    breakfast_time: profile?.breakfast_time ?? null,
    lunch_time: profile?.lunch_time ?? null,
    dinner_time: profile?.dinner_time ?? null,
  };
  // Skipped meals show as "None"; nothing set at all shows "Not set".
  const describedMeals = describeMealTimes(mealTimes);
  const mealsSet = describedMeals !== null;
  const mealSummary = describedMeals ?? 'Not set';

  function handleSaved(message: string) {
    setDialog(null);
    setNotice(message);
    refresh();
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <header>
        <p className="text-sm font-medium text-brand-700">Your account</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">User Profile</h1>
        <p className="mt-1 text-sm text-slate-500">Keep your details and sign-in information up to date.</p>
      </header>

      {notice && (
        <div
          role="status"
          className="animate-fade-up flex items-start justify-between gap-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
        >
          <p>{notice}</p>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="shrink-0 font-medium text-emerald-800 hover:underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {loadState === 'loading' && (
        <div className="flex items-center justify-center gap-3 py-24 text-sm text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin text-brand-600" aria-hidden="true" />
          Loading your profile
        </div>
      )}

      {loadState === 'error' && (
        <div className="animate-fade-up mx-auto max-w-md rounded-2xl border border-rose-200 bg-white px-6 py-10 text-center shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900">We could not load your profile</h2>
          <p className="mt-2 text-sm text-slate-500">{errorMessage}</p>
          <button type="button" onClick={refresh} className="btn-primary mt-6">
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Try again
          </button>
        </div>
      )}

      {loadState === 'ready' && (
        <>
          {access.loadState === 'ready' && !access.isPremium && (
            <section
              aria-labelledby="upgrade-heading"
              className="animate-fade-up flex flex-col gap-4 rounded-2xl border border-brand-200 bg-brand-50 p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:p-6"
            >
              <div className="space-y-1">
                <h2 id="upgrade-heading" className="text-base font-semibold text-slate-900">
                  You're on the Free plan
                </h2>
                <p className="text-sm leading-relaxed text-slate-600">
                  Upgrade for unlimited medications, the Weekly view, and health recommendations.
                </p>
              </div>
              <button type="button" onClick={onUpgrade} className="btn-primary shrink-0">
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                Upgrade to Premium
              </button>
            </section>
          )}

          <section
            aria-label="Account details"
            className="animate-fade-up divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
          >
            <AccountRow
              icon={Cake}
              title="Birthday"
              value={birthDate ? describeBirthday(birthDate, new Date()) : 'Not set'}
              actionLabel={birthDate ? 'Change' : 'Add'}
              onAction={() => setDialog('birthday')}
            />
            <AccountRow
              icon={Ruler}
              title="Height"
              value={height !== null ? formatHeight(height) : 'Not set'}
              actionLabel={height !== null ? 'Change' : 'Add'}
              onAction={() => setDialog('height')}
            />
            <AccountRow
              icon={Scale}
              title="Weight"
              value={weight !== null ? `${weight} lbs` : 'Not set'}
              actionLabel={weight !== null ? 'Change' : 'Add'}
              onAction={() => setDialog('weight')}
            />
            <AccountRow
              icon={Utensils}
              title="Meal times"
              value={mealSummary}
              actionLabel={mealsSet ? 'Change' : 'Add'}
              onAction={() => setDialog('meals')}
            />
            <AccountRow
              icon={Mail}
              title="Email address"
              value={email ?? 'No email on file'}
              actionLabel="Change"
              onAction={() => setDialog('email')}
            />
            <AccountRow
              icon={KeyRound}
              title="Password"
              value="••••••••"
              actionLabel="Change"
              onAction={() => setDialog('password')}
            />
          </section>

          <div className="flex justify-center">
            <SignOutButton />
          </div>

          <section
            aria-labelledby="delete-account-heading"
            className="animate-fade-up rounded-2xl border border-rose-200 bg-white p-5 text-center shadow-sm sm:p-6"
          >
            <div className="flex flex-col items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
                <TriangleAlert className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="max-w-md">
                <h2 id="delete-account-heading" className="text-base font-semibold text-slate-900">
                  Delete account
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Permanently remove your account and everything saved in it. This cannot be undone.
                </p>
              </div>
              <button type="button" onClick={() => setDialog('delete')} className="btn-danger mt-1">
                Delete account
              </button>
            </div>
          </section>
        </>
      )}

      {dialog === 'birthday' && (
        <BirthdayDialog
          currentBirthDate={birthDate}
          onClose={() => setDialog(null)}
          onSaved={handleSaved}
        />
      )}
      {dialog === 'height' && (
        <HeightDialog
          currentHeight={height}
          onClose={() => setDialog(null)}
          onSaved={handleSaved}
        />
      )}
      {dialog === 'weight' && (
        <WeightDialog
          currentWeight={weight}
          onClose={() => setDialog(null)}
          onSaved={handleSaved}
        />
      )}
      {dialog === 'meals' && (
        <MealTimesDialog
          current={mealTimes}
          sleep={{ wake_time: profile?.wake_time ?? null, bedtime: profile?.bedtime ?? null }}
          onClose={() => setDialog(null)}
          onSaved={handleSaved}
        />
      )}
      {dialog === 'email' && (
        <EmailDialog currentEmail={email} onClose={() => setDialog(null)} onSaved={handleSaved} />
      )}
      {dialog === 'password' && <PasswordDialog onClose={() => setDialog(null)} onSaved={handleSaved} />}
      {dialog === 'delete' && <DeleteAccountDialog onClose={() => setDialog(null)} />}
    </div>
  );
}
