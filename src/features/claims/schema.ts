import { z } from 'zod';

import type { ClaimKind, ClaimRow, ClaimStatus } from '@/lib/database.types';

export const CLAIM_KINDS: { key: ClaimKind; label: string }[] = [
  { key: 'repair', label: 'Repair' },
  { key: 'replacement', label: 'Replacement' },
  { key: 'refund', label: 'Refund' },
  { key: 'service', label: 'Service' },
];

export const CLAIM_STATUSES: { key: ClaimStatus; label: string }[] = [
  { key: 'open', label: 'Open' },
  { key: 'in_progress', label: 'In progress' },
  { key: 'resolved', label: 'Resolved' },
  { key: 'rejected', label: 'Rejected' },
];

export const CLAIM_KIND_LABEL = Object.fromEntries(CLAIM_KINDS.map((k) => [k.key, k.label])) as Record<
  ClaimKind,
  string
>;
export const CLAIM_STATUS_LABEL = Object.fromEntries(
  CLAIM_STATUSES.map((s) => [s.key, s.label])
) as Record<ClaimStatus, string>;

/** A claim is finished once it has an outcome; only then does it get a resolved date. */
export function isClosedStatus(status: ClaimStatus): boolean {
  return status === 'resolved' || status === 'rejected';
}

const trimmedOptional = z
  .string()
  .trim()
  .transform((value) => (value.length ? value : null))
  .nullable();

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use the format YYYY-MM-DD');

export const claimFormSchema = z
  .object({
    issue: z.string().trim().min(1, 'Describe what went wrong'),
    kind: z.enum(['repair', 'replacement', 'refund', 'service']),
    status: z.enum(['open', 'in_progress', 'resolved', 'rejected']),
    reference_number: trimmedOptional,
    service_center: trimmedOptional,
    opened_on: isoDate,
    resolved_on: isoDate.nullable(),
    cost: z.number({ error: 'Cost must be a number' }).nonnegative('Cost cannot be negative').nullable(),
    notes: trimmedOptional,
  })
  // An open claim can't have a resolved date, whatever the form last held.
  .transform((claim) => ({
    ...claim,
    resolved_on: isClosedStatus(claim.status) ? claim.resolved_on : null,
  }))
  .refine((claim) => !claim.resolved_on || claim.resolved_on >= claim.opened_on, {
    message: 'Can’t be before the claim was opened',
    path: ['resolved_on'],
  });

export type ClaimFormValues = z.input<typeof claimFormSchema>;
export type ClaimFormOutput = z.output<typeof claimFormSchema>;
export type ClaimFormErrors = Record<string, string>;

export const emptyClaimForm = (today: string): ClaimFormValues => ({
  issue: '',
  kind: 'repair',
  status: 'open',
  reference_number: null,
  service_center: null,
  opened_on: today,
  resolved_on: null,
  cost: null,
  notes: null,
});

export const claimToFormValues = (claim: ClaimRow): ClaimFormValues => ({
  issue: claim.issue,
  kind: claim.kind,
  status: claim.status,
  reference_number: claim.reference_number,
  service_center: claim.service_center,
  opened_on: claim.opened_on,
  resolved_on: claim.resolved_on,
  cost: claim.cost === null ? null : Number(claim.cost),
  notes: claim.notes,
});

export function validateClaimForm(
  values: ClaimFormValues
): { data: ClaimFormOutput; errors: null } | { data: null; errors: ClaimFormErrors } {
  const parsed = claimFormSchema.safeParse(values);
  if (parsed.success) return { data: parsed.data, errors: null };

  const errors: ClaimFormErrors = {};
  for (const issue of parsed.error.issues) {
    errors[String(issue.path[0])] ??= issue.message;
  }
  return { data: null, errors };
}
