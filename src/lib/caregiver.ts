import { supabase } from '@/lib/supabase';

export interface CaregiverLink {
  id: string;
  patient_id: string;
  caregiver_id: string;
  patient_email: string;
  caregiver_email: string;
  status: 'pending' | 'active';
  created_at: string;
}

const FRIENDLY_ERRORS: Record<string, string> = {
  NOT_SIGNED_IN: 'You appear to be signed out. Please log in again.',
  INVALID_EMAIL: 'Enter a valid email address.',
  CANNOT_ADD_SELF: 'You cannot add yourself as a patient.',
  REQUEST_NOT_FOUND: 'That request is no longer waiting for a response.',
  LINK_NOT_FOUND: 'That connection has already ended.',
};

function toCaregiverError(error: { message: string }, fallback: string): Error {
  const code = Object.keys(FRIENDLY_ERRORS).find((key) => error.message.includes(key));
  return new Error(code ? FRIENDLY_ERRORS[code] : fallback);
}

export async function listCaregiverLinks(): Promise<CaregiverLink[]> {
  const { data, error } = await supabase.rpc('list_caregiver_links');
  if (error) {
    console.error('Could not load caregiver links:', error);
    throw toCaregiverError(error, 'Could not load caregiver access. Please try again.');
  }
  return (data ?? []) as CaregiverLink[];
}

export async function requestPatientAccess(patientEmail: string): Promise<void> {
  const { error } = await supabase.rpc('request_patient_access', { p_patient_email: patientEmail.trim() });
  if (error) {
    console.error('Could not send caregiver request:', error);
    throw toCaregiverError(error, 'Could not send the request. Please try again.');
  }
}

export async function respondToCaregiverRequest(linkId: string, accept: boolean): Promise<void> {
  const { error } = await supabase.rpc('respond_to_caregiver_request', { p_link_id: linkId, p_accept: accept });
  if (error) {
    console.error('Could not respond to caregiver request:', error);
    throw toCaregiverError(error, 'Could not update the request. Please try again.');
  }
}

export async function endCaregiverLink(linkId: string): Promise<void> {
  const { error } = await supabase.rpc('end_caregiver_link', { p_link_id: linkId });
  if (error) {
    console.error('Could not end caregiver link:', error);
    throw toCaregiverError(error, 'Could not update access. Please try again.');
  }
}
