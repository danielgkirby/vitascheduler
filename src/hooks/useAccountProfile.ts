import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { fetchProfile } from '@/lib/api';
import type { Profile } from '@/types';

export type AccountLoadState = 'loading' | 'ready' | 'error';

export function useAccountProfile() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [email, setEmail] = useState<string | null>(null);
  const [loadState, setLoadState] = useState<AccountLoadState>('loading');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoadState('loading');
    setErrorMessage(null);
    try {
      const [nextProfile, userResult] = await Promise.all([fetchProfile(), supabase.auth.getUser()]);
      if (userResult.error || !userResult.data.user) throw new Error('Could not load your account.');
      setProfile(nextProfile);
      setEmail(userResult.data.user.email ?? null);
      setLoadState('ready');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Could not load your account.');
      setLoadState('error');
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return { profile, email, loadState, errorMessage, refresh: load };
}
