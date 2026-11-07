import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import AuthGate from '@/components/auth/AuthGate';
import { registerReminderServiceWorker } from '@/lib/notifications';
import './index.css';

registerReminderServiceWorker();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AuthGate>
      {(userId) => <App userId={userId} />}
    </AuthGate>
  </StrictMode>
);
