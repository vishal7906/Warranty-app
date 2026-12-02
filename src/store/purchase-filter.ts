import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { PurchaseSort } from '@/features/purchases/sort';
import type { WarrantyStatus } from '@/features/purchases/warranty';

type PurchaseFilterState = {
  status: WarrantyStatus | 'all';
  category: string | null;
  sort: PurchaseSort;
  setStatus: (status: WarrantyStatus | 'all') => void;
  setCategory: (category: string | null) => void;
  setSort: (sort: PurchaseSort) => void;
  reset: () => void;
};

export const usePurchaseFilter = create<PurchaseFilterState>()(
  persist(
    (set) => ({
      status: 'all',
      category: null,
      sort: 'expiry',
      setStatus: (status) => set({ status }),
      setCategory: (category) => set({ category }),
      setSort: (sort) => set({ sort }),
      reset: () => set({ status: 'all', category: null }),
    }),
    {
      name: 'warranty-app/purchase-filter',
      storage: createJSONStorage(() => AsyncStorage),
      // Only the sort order is a lasting preference; filters start fresh.
      partialize: ({ sort }) => ({ sort }),
    }
  )
);
