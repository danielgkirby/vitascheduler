import { useState, type FormEvent } from 'react';
import { Loader2 } from 'lucide-react';
import Modal from '@/components/Modal';
import { changeEmail } from '@/lib/auth';

interface EmailDialogProps {
  currentEmail: string | null;
  onClose: () => void;
  onSaved: (message: string) => void;
}

export default function EmailDialog({ currentEmail, onClose, onSaved }: EmailDialogProps) {
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    const trimmed = email.trim();
    if (!trimmed.includes('@')) {
      setErrorMessage('Please enter a valid email address.');
      return;
    }
    if (trimmed.toLowerCase() === currentEmail?.toLowerCase()) {
      setErrorMessage('That is already your email address.');
      return;
    }

    setSubmitting(true);
    setErrorMessage(null);
    try {
      const { confirmationPending } = await changeEmail(trimmed);
      onSaved(
        confirmationPending
          ? 'We sent a confirmation link to your new email address. Your email changes once you confirm it.'
          : 'Your email address has been updated.',
      );
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Could not update your email. Please try again.');
      setSubmitting(false);
    }
  }

  return (
    <Modal
      title="Email address"
      description={currentEmail ? `Currently ${currentEmail}` : undefined}
      onClose={onClose}
      maxWidthClass="max-w-md"
      footer={
        <>
          <button type="button" onClick={onClose} className="btn-secondary justify-center">
            Cancel
          </button>
          <button type="submit" form="email-form" disabled={submitting} className="btn-primary justify-center">
            {submitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            Save email
          </button>
        </>
      }
    >
      <form id="email-form" onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div>
          <label htmlFor="email-input" className="label-base">
            New email address
          </label>
          <input
            id="email-input"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="input-base"
            maxLength={254}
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
