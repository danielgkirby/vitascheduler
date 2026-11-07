import { Check, Circle } from 'lucide-react';
import { PASSWORD_RULES } from '@/lib/passwordRules';

interface PasswordRequirementsProps {
  password: string;
  /** id of the element this list describes, for screen readers (aria-describedby). */
  id: string;
}

/** Live checklist under a new-password field; each rule turns green once it's met. */
export default function PasswordRequirements({ password, id }: PasswordRequirementsProps) {
  return (
    <ul id={id} className="mt-2 space-y-1 text-sm" aria-label="Password requirements">
      {PASSWORD_RULES.map((rule) => {
        const met = rule.test(password);
        return (
          <li key={rule.id} className={`flex items-center gap-2 ${met ? 'text-emerald-700' : 'text-slate-500'}`}>
            {met
              ? <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
              : <Circle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
            <span>
              {rule.label}
              <span className="sr-only">{met ? ' (done)' : ' (not yet)'}</span>
            </span>
          </li>
        );
      })}
    </ul>
  );
}
