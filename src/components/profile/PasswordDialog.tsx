import { useState, type FormEvent } from 'react';
import { Loader2 } from 'lucide-react';
import Modal from '@/components/Modal';
import PasswordRequirements from '@/components/auth/PasswordRequirements';
import PasswordInput from '@/components/auth/PasswordInput';
import { changePassword } from '@/lib/auth';
import { passwordRuleError } from '@/lib/passwordRules';

interface PasswordDialogProps {
  onClose: () => void;
  onSaved: (message: string) => void;
}

export default function PasswordDialog({ onClose, onSaved }: PasswordDialogProps) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    if (!currentPassword) {
      setErrorMessage('Enter your current password.');
      return;
    }
    const ruleError = passwordRuleError(newPassword);
    if (ruleError) {
      setErrorMessage(ruleError);
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMessage('The two new passwords do not match.');
      return;
    }
    if (newPassword === currentPassword) {
      setErrorMessage('Choose a password that is different from your current one.');
      return;
    }

    setSubmitting(true);
    setErrorMessage(null);
    try {
      await changePassword(currentPassword, newPassword);
      onSaved('Your password has been updated.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Could not update your password. Please try again.');
      setSubmitting(false);
    }
  }

  return (
    <Modal
      title="Password"
      description="Enter your current password to set a new one."
      onClose={onClose}
      maxWidthClass="max-w-md"
      footer={
        <>
          <button type="button" onClick={onClose} className="btn-secondary justify-center">
            Cancel
          </button>
          <button type="submit" form="password-form" disabled={submitting} className="btn-primary justify-center">
            {submitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            Update password
          </button>
        </>
      }
    >
      <form id="password-form" onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div>
          <label htmlFor="current-password" className="label-base">
            Current password
          </label>
          <PasswordInput
            id="current-password"
            autoComplete="current-password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            className="input-base"
            maxLength={72}
            autoFocus
          />
        </div>
        <div>
          <label htmlFor="new-password" className="label-base">
            New password
          </label>
          <PasswordInput
            id="new-password"
            autoComplete="new-password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="Create a password"
            className="input-base"
            maxLength={72}
            aria-describedby="new-password-rules"
          />
          <PasswordRequirements id="new-password-rules" password={newPassword} />
        </div>
        <div>
          <label htmlFor="confirm-new-password" className="label-base">
            Confirm new password
          </label>
          <PasswordInput
            id="confirm-new-password"
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Type it again"
            className="input-base"
            maxLength={72}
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
