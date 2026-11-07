import type { Purchase } from '@/types';

export const FREE_MEDICATION_LIMIT = 3;

const FREE_LIMIT_MESSAGE = `Free accounts can track up to ${FREE_MEDICATION_LIMIT} medications. Upgrade to Premium for unlimited medications.`;

export class FreeLimitError extends Error {
  constructor() {
    super(FREE_LIMIT_MESSAGE);
    this.name = 'FreeLimitError';
  }
}

export function hasPremiumAccess(purchases: Purchase[]): boolean {
  return purchases.some((purchase) => purchase.status === 'active');
}
