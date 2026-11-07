import { useState } from 'react';
import { LogOut } from 'lucide-react';
import { signOut } from '@/lib/auth';

export default function SignOutButton() {
  const [signingOut, setSigningOut] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleClick() {
    setSigningOut(true);
    setErrorMessage(null);
    try {
      await signOut();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Could not log out. Please try again.');
      setSigningOut(false);
    }
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <button
        type="button"
        onClick={handleClick}
        disabled={signingOut}
        className="btn-secondary !px-3 !py-2 text-sm"
      >
        <LogOut className="h-4 w-4" aria-hidden="true" />
        Log out
      </button>
      {errorMessage && (
        <p role="alert" className="text-xs text-rose-700">
          {errorMessage}
        </p>
      )}
    </div>
  );
}
