import { lazy, Suspense } from 'react';
import { isBackendConfigured } from '@/lib/backendConfig';

const DemoApp = lazy(() => import('./demo/DemoApp'));
const AuthenticatedApp = lazy(() => import('./AuthenticatedApp'));

export default function Root() {
  // Demo visits never import the authenticated app or initialize its backend client.
  const demoRequested = new URLSearchParams(window.location.search).get('demo') === '1';
  const Page = demoRequested || !isBackendConfigured() ? DemoApp : AuthenticatedApp;
  return <Suspense fallback={<p role="status" className="p-8 text-center text-slate-600">Loading VitaScheduler...</p>}>
    <Page />
  </Suspense>;
}
