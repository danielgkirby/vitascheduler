import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';

export function useAuthSession() {
  const [userId, setUserId] = useState<string | null>();

  useEffect(() => {
    let active = true;

    supabase.auth.getSession().then(({ data }) => {
      if (active) setUserId(data.session?.user.id ?? null);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (active) setUserId(session?.user.id ?? null);
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  return userId;
}
