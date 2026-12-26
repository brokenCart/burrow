import { useSyncExternalStore } from "react";
import { INSTALL_OFFERED } from "./config/site";
import { isInAppBrowser } from "./sign-in";

/** Chrome's offer to install the app. It can be used once. */
type Offer = Event & { prompt: () => Promise<unknown> };
declare global {
  interface Window {
    /** Put here by CATCH_INSTALL. */
    installOffer?: Offer;
  }
}

/** iPads say they are Macs, but no Mac has a touchscreen. */
const isApple = ({ userAgent, maxTouchPoints }: Pick<Navigator, "userAgent" | "maxTouchPoints">) =>
  /iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1);

/**
 * How Burrow can be installed here: the browser asks, or the reader is shown the steps, as on
 * iPhones, where no button can do it. Undefined if it is installed already or can't be.
 */
export function installWay(): "ask" | "steps" | undefined {
  if (matchMedia("(display-mode: standalone)").matches) return undefined;
  if (window.installOffer) return "ask";
  return isApple(navigator) && !isInAppBrowser(navigator.userAgent) ? "steps" : undefined;
}

/** Has the browser ask. An offer that has been used is gone, whatever the answer was. */
export function askToInstall() {
  const offer = window.installOffer;
  window.installOffer = undefined;
  dispatchEvent(new Event(INSTALL_OFFERED));
  offer?.prompt().catch(() => {});
}

function subscribe(notify: () => void) {
  const installed = () => {
    window.installOffer = undefined;
    notify();
  };
  addEventListener(INSTALL_OFFERED, notify);
  addEventListener("appinstalled", installed);
  return () => {
    removeEventListener(INSTALL_OFFERED, notify);
    removeEventListener("appinstalled", installed);
  };
}

export const useInstallWay = () => useSyncExternalStore(subscribe, installWay, () => undefined);
