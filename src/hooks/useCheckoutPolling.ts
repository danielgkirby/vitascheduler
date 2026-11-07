import { useEffect, useState } from 'react';

const POLL_INTERVAL_MS = 2000;
const POLL_TIMEOUT_MS = 30000;

export function useCheckoutPolling(poll: () => void, alreadyPremium: boolean) {
  const [awaitingCheckout] = useState(
    () => new URLSearchParams(window.location.search).get('checkout') === 'success',
  );

  useEffect(() => {
    if (!awaitingCheckout || alreadyPremium) return;
    const interval = window.setInterval(poll, POLL_INTERVAL_MS);
    const timeout = window.setTimeout(() => window.clearInterval(interval), POLL_TIMEOUT_MS);
    return () => {
      window.clearInterval(interval);
      window.clearTimeout(timeout);
    };
  }, [awaitingCheckout, alreadyPremium, poll]);
}
