import { useCallback, useState } from 'react';

/**
 * Pull-to-refresh state that only a pull turns on. A RefreshControl driven
 * by a query's `isRefetching` spins for every background refetch too
 * (returning to the app, a save on another screen), and on iOS one that
 * starts and ends while its list is off screen, on a hidden tab, leaves the
 * list pushed down by the spinner's height.
 */
export function usePullToRefresh(refetch: () => Promise<unknown>) {
  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await refetch();
    } finally {
      setRefreshing(false);
    }
  }, [refetch]);
  return { refreshing, onRefresh };
}
