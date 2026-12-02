import AsyncStorage from "@react-native-async-storage/async-storage";
import NetInfo from "@react-native-community/netinfo";
import { createAsyncStoragePersister } from "@tanstack/query-async-storage-persister";
import { focusManager, onlineManager, QueryClient, type Query } from "@tanstack/react-query";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import { useEffect, useState, type ReactNode } from "react";
import { AppState } from "react-native";

/** How long cached data survives with the app closed, so it opens with something to show offline. */
const CACHE_MAX_AGE = 7 * 24 * 60 * 60 * 1000;
/** Bump when a cached query's shape changes, so old caches are thrown away rather than misread. */
const CACHE_BUSTER = "2";

// Queries pause while offline and resume on reconnect, instead of failing
// and replacing the cached list with an error.
if (process.env.EXPO_OS !== "web") {
  onlineManager.setEventListener((setOnline) => NetInfo.addEventListener((state) => setOnline(Boolean(state.isConnected))));
}

export const queryPersister = createAsyncStoragePersister({
  storage: AsyncStorage,
  key: "warranty-app/query-cache",
});

/** Signed receipt URLs expire within the hour, so they're never written to disk. */
function shouldPersist(query: Query): boolean {
  const [scope, kind] = query.queryKey;
  return query.state.status === "success" && !(scope === "receipts" && kind === "signed-url");
}

export function QueryProvider({ children }: { children: ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30_000,
            // Kept in memory as long as on disk; a query dropped from memory
            // would also be dropped from the persisted cache.
            gcTime: CACHE_MAX_AGE,
            retry: 1,
          },
          mutations: {
            // Fail straight away offline rather than pausing, so a Save
            // button shows an error instead of spinning until reconnect.
            networkMode: "always",
          },
        },
      }),
  );

  // Treat returning to the app as a focus event, so stale lists refresh.
  useEffect(() => {
    if (process.env.EXPO_OS === "web") return;
    const subscription = AppState.addEventListener("change", (state) => focusManager.setFocused(state === "active"));
    return () => subscription.remove();
  }, []);

  return (
    <PersistQueryClientProvider
      client={client}
      persistOptions={{
        persister: queryPersister,
        maxAge: CACHE_MAX_AGE,
        buster: CACHE_BUSTER,
        dehydrateOptions: { shouldDehydrateQuery: shouldPersist },
      }}
    >
      {children}
    </PersistQueryClientProvider>
  );
}
