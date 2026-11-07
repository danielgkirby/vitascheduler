import { useState, type FormEvent } from 'react';
import { Loader2 } from 'lucide-react';
import Modal from '@/components/Modal';
import { deleteAccount } from '@/lib/auth';

interface DeleteAccountDialogProps {
  onClose: () => void;
}

const CONFIRM_WORD = 'DELETE';

export default function DeleteAccountDialog({ onClose }: DeleteAccountDialogProps) {
  const [confirmation, setConfirmation] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const confirmed = confirmation.trim() === CONFIRM_WORD;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!confirmed || submitting) return;

    setSubmitting(true);
    setErrorMessage(null);
    try {
      await deleteAccount();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Could not delete your account. Please try again.');
      setSubmitting(false);
    }
  }

  return (
    <Modal
      title="Delete your account?"
      description="This permanently removes your profile, medications, schedule history, and purchases. It cannot be undone."
      onClose={onClose}
      maxWidthClass="max-w-md"
      footer={
        <>
          <button type="button" onClick={onClose} disabled={submitting} className="btn-secondary justify-center">
            Keep my account
          </button>
          <button
            type="submit"
            form="delete-account-form"
            disabled={!confirmed || submitting}
            className="btn-danger justify-center disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            Delete account
          </button>
        </>
      }
    >
      <form id="delete-account-form" onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div>
          <label htmlFor="delete-confirm" className="label-base">
            Type {CONFIRM_WORD} to confirm
          </label>
          <input
            id="delete-confirm"
            type="text"
            autoComplete="off"
            value={confirmation}
            onChange={(e) => setConfirmation(e.target.value)}
            className="input-base"
            autoFocus
          />
        </div>
        {errorMessage && (
          <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {errorMessage}
          </p>
        )}
      </form>
    </Modal>
  );
}
