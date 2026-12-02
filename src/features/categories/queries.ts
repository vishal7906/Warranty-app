import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';

import { DEFAULT_CATEGORIES, type CategoryOption } from '@/constants/categories';
import { addCategory, deleteCategory, listCategories } from '@/features/categories/api';
import type { CategoryRow } from '@/lib/database.types';

export const categoryKeys = {
  all: ['categories'] as const,
};

export function useCustomCategories() {
  return useQuery({ queryKey: categoryKeys.all, queryFn: listCategories });
}

/** Adds to the cached list on tap; the refetch afterwards brings the real row. */
export function useAddCategory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (name: string) => addCategory(name),
    onMutate: async (name) => {
      await queryClient.cancelQueries({ queryKey: categoryKeys.all });
      const previous = queryClient.getQueryData<CategoryRow[]>(categoryKeys.all);
      const optimistic: CategoryRow = {
        id: `pending-${name}`,
        user_id: '',
        name: name.trim(),
        created_at: new Date().toISOString(),
      };
      queryClient.setQueryData<CategoryRow[]>(categoryKeys.all, (current = []) =>
        [...current, optimistic].sort((a, b) => a.name.localeCompare(b.name))
      );
      return { previous };
    },
    onError: (_error, _name, context) => {
      queryClient.setQueryData(categoryKeys.all, context?.previous);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: categoryKeys.all }),
  });
}

export function useDeleteCategory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteCategory(id),
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: categoryKeys.all });
      const previous = queryClient.getQueryData<CategoryRow[]>(categoryKeys.all);
      queryClient.setQueryData<CategoryRow[]>(categoryKeys.all, (current = []) =>
        current.filter((category) => category.id !== id)
      );
      return { previous };
    },
    onError: (_error, _id, context) => {
      queryClient.setQueryData(categoryKeys.all, context?.previous);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: categoryKeys.all }),
  });
}

/** Built-in categories plus the user's own, deduped case-insensitively. */
export function useCategoryOptions(): CategoryOption[] {
  const { data: custom } = useCustomCategories();

  return useMemo(() => {
    const extra = (custom ?? [])
      .filter(
        (category) =>
          !DEFAULT_CATEGORIES.some((c) => c.label.toLowerCase() === category.name.toLowerCase())
      )
      .map((category): CategoryOption => ({ key: category.name, label: category.name, emoji: '🏷️' }));

    return [...DEFAULT_CATEGORIES, ...extra];
  }, [custom]);
}

/** The existing option with this name, if any, so adding a duplicate selects it instead. */
export function findCategory(options: CategoryOption[], name: string): CategoryOption | undefined {
  const needle = name.trim().toLowerCase();
  return options.find((option) => option.label.toLowerCase() === needle);
}
