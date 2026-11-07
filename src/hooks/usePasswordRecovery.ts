import { useCallback, useEffect, useState } from 'react';
import { clearRecoveryPending, isRecoveryPending, markRecoveryPending } from '@/lib/passwordRecovery';
import { supabase } from '@/lib/supabase';

/**
 * True while a user who arrived from a password-reset email still needs to choose a
 * new password. Two signals feed it:
 *  1. passwordRecovery.ts saw `type=recovery` in the URL at startup (reliable even if
 *     this hook subscribes after Supabase has already processed the link).
 *  2. Supabase's PASSWORD_RECOVERY auth event, as a backup.
 */
export function usePasswordRecovery() {
  const [recovering, setRecovering] = useState(isRecoveryPending);

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') {
        markRecoveryPending();
        setRecovering(true);
      } else if (event === 'SIGNED_OUT' || (event === 'INITIAL_SESSION' && !session)) {
        // INITIAL_SESSION with no session: the reset link was invalid or expired, so no one
        // was signed in. Drop the flag so a later normal login isn't sent to the reset screen.
        clearRecoveryPending();
        setRecovering(false);
      }
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const finishRecovery = useCallback(() => {
    clearRecoveryPending();
    setRecovering(false);
  }, []);

  return { recovering, finishRecovery };
}
