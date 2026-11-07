import type { Purchase } from '@/types';

export const FREE_MEDICATION_LIMIT = 3;

export const FREE_LIMIT_MESSAGE = `Free accounts can track up to ${FREE_MEDICATION_LIMIT} medications. Upgrade to Premium on the Plans tab for unlimited medications.`;

export function hasPremiumAccess(purchases: Purchase[]): boolean {
  return purchases.some((purchase) => purchase.status === 'active');
}
