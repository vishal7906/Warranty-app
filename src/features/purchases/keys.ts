export const purchaseKeys = {
  all: ['purchases'] as const,
  list: () => [...purchaseKeys.all, 'list'] as const,
  detail: (id: string) => [...purchaseKeys.all, 'detail', id] as const,
};
