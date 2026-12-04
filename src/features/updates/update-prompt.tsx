import { usePathname } from "expo-router";
import * as Updates from "expo-updates";
import { useEffect, useRef, useState } from "react";
import { AppState } from "react-native";

import { ConfirmTray } from "@/design";

/** Never check more often than this; Expo's update server rate-limits. */
const MIN_CHECK_GAP_MS = 15 * 60 * 1000;

/** Screens where a restart would throw away what the user is typing. */
const FORM_PATHS = ["/edit-purchase", "/claim-form", "/receipt"];

/**
 * Over-the-air updates, kept out of the way. The first check and download
 * happen natively at launch (`checkAutomatically: ON_LOAD`) and are applied
 * on the next cold start, so launch never waits on the network. This adds a
 * check each time the app comes back to the foreground; a finished download
 * is then offered once as a restart, which "Later" leaves for the next open.
 *
 * Does nothing where updates are off: development builds, Expo Go, or a
 * build without an update URL. Nothing here sends account or purchase data.
 */
export function UpdatePrompt() {
  // Constant for the life of the app, so the hook below is never conditional.
  if (!Updates.isEnabled) return null;
  return <UpdateFlow />;
}

function UpdateFlow() {
  const { isUpdatePending, downloadedUpdate } = Updates.useUpdates();
  const pathname = usePathname();
  const updateId = downloadedUpdate?.updateId ?? (isUpdatePending ? "pending" : null);

  const [open, setOpen] = useState(false);
  const [declinedId, setDeclinedId] = useState<string | null>(null);
  const [restarting, setRestarting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const lastState = useRef(AppState.currentState);
  // Set on mount: the launch check already ran natively, so the first
  // foreground check waits out the gap.
  const lastCheck = useRef(0);
  const checking = useRef(false);

  useEffect(() => {
    lastCheck.current = Date.now();
  }, []);

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      const returned = state === "active" && lastState.current !== "active";
      lastState.current = state;
      if (!returned) return;

      if (updateId) {
        const inForm = FORM_PATHS.some((path) => pathname.startsWith(path));
        if (updateId !== declinedId && !inForm) setOpen(true);
        return;
      }

      if (checking.current || Date.now() - lastCheck.current < MIN_CHECK_GAP_MS) return;
      checking.current = true;
      lastCheck.current = Date.now();
      void (async () => {
        try {
          const check = await Updates.checkForUpdateAsync();
          if (check.isAvailable || check.isRollBackToEmbedded) await Updates.fetchUpdateAsync();
        } catch {
          // Offline, rate-limited or no update: nothing to tell the user.
        } finally {
          checking.current = false;
        }
      })();
    });
    return () => subscription.remove();
  }, [updateId, declinedId, pathname]);

  const later = () => {
    setDeclinedId(updateId);
    setOpen(false);
    setError(null);
  };

  const restart = async () => {
    setRestarting(true);
    setError(null);
    try {
      await Updates.reloadAsync();
    } catch {
      setRestarting(false);
      setError("Couldn't restart. The update will install the next time you open the app.");
    }
  };

  return (
    <ConfirmTray
      visible={open && Boolean(updateId)}
      onClose={later}
      onConfirm={() => void restart()}
      icon="refresh"
      title="Update ready"
      message="A new version of Warranty Manager has been downloaded. Restart to start using it."
      confirmLabel="Restart now"
      cancelLabel="Later"
      busy={restarting}
      error={error}
    />
  );
}
