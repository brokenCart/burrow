import { useSyncExternalStore } from "react";

const subscribe = (notify: () => void) => {
  addEventListener("online", notify);
  addEventListener("offline", notify);
  return () => {
    removeEventListener("online", notify);
    removeEventListener("offline", notify);
  };
};

/** False only when the device knows that it has no connection. */
export const useOnline = () => useSyncExternalStore(subscribe, () => navigator.onLine, () => true);
