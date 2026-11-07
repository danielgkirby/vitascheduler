import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';

export type AuthStatus = 'loading' | 'signed-out' | 'signed-in';

export function useAuthSession(): AuthStatus {
  const [status, setStatus] = useState<AuthStatus>('loading');

  useEffect(() => {
    let active = true;

    supabase.auth.getSession().then(({ data }) => {
      if (active) setStatus(data.session ? 'signed-in' : 'signed-out');
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (active) setStatus(session ? 'signed-in' : 'signed-out');
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  return status;
}
