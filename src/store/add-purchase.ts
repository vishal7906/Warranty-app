import { create } from 'zustand';

type AddPurchaseState = {
  visible: boolean;
  show: () => void;
  hide: () => void;
};

/** Whether the add-purchase flow is open. Opened from the tab bar's add button and empty states. */
export const useAddPurchase = create<AddPurchaseState>()((set) => ({
  visible: false,
  show: () => set({ visible: true }),
  hide: () => set({ visible: false }),
}));
