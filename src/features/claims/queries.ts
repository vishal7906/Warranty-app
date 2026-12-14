import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import {
  createClaim,
  deleteClaim,
  getClaim,
  listOpenClaimOwners,
  listClaims,
  updateClaim,
} from '@/features/claims/api';
import type { ClaimFormOutput } from '@/features/claims/schema';

export const claimKeys = {
  all: ['claims'] as const,
  list: (purchaseId: string) => [...claimKeys.all, 'list', purchaseId] as const,
  detail: (id: string) => [...claimKeys.all, 'detail', id] as const,
  /** Which purchases have a claim still open; under `all`, so every claim change refreshes it. */
  openOwners: () => [...claimKeys.all, 'open-owners'] as const,
};

/** The ids of purchases with a claim open or in progress. */
export function useOpenClaimOwners() {
  return useQuery({ queryKey: claimKeys.openOwners(), queryFn: listOpenClaimOwners });
}

export function useClaims(purchaseId: string) {
  return useQuery({
    queryKey: claimKeys.list(purchaseId),
    queryFn: () => listClaims(purchaseId),
    enabled: Boolean(purchaseId),
  });
}

export function useClaim(id: string | undefined) {
  return useQuery({
    queryKey: claimKeys.detail(id ?? ''),
    queryFn: () => getClaim(id!),
    enabled: Boolean(id),
  });
}

export function useSaveClaim(purchaseId: string, claimId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (values: ClaimFormOutput) =>
      claimId ? updateClaim(claimId, values) : createClaim(purchaseId, values),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: claimKeys.all }),
  });
}

export function useDeleteClaim() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteClaim(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: claimKeys.all }),
  });
}
