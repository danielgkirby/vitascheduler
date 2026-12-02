import { useEffect } from 'react';
import App from './App';
import AuthGate from '@/components/auth/AuthGate';
import { registerReminderServiceWorker } from '@/lib/notifications';

export default function AuthenticatedApp() {
  useEffect(() => { registerReminderServiceWorker(); }, []);
  return <AuthGate>{(userId) => <App userId={userId} />}</AuthGate>;
}
