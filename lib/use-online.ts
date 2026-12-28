import { useEffect, useEffectEvent, useSyncExternalStore } from "react";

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

/** Goes on by itself when the connection comes back, for something that is waiting for it. */
export function useWhenOnline(waiting: boolean, goOn: () => void) {
  const again = useEffectEvent(goOn);
  useEffect(() => {
    if (!waiting) return;
    const back = () => again();
    addEventListener("online", back);
    return () => removeEventListener("online", back);
  }, [waiting]);
}
