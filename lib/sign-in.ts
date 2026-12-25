import { useSyncExternalStore } from "react";

/** Goes to Google, and comes back to this same place. Rejects if it can't start. */
export async function signIn() {
  const here = location.pathname + location.search + location.hash;
  const response = await fetch("/api/auth/sign-in/social", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ provider: "google", callbackURL: here, errorCallbackURL: location.pathname }),
  });
  const { url } = (await response.json()) as { url?: string };
  if (!url) throw new Error("No sign-in address.");
  location.assign(url);
}

/** The Google account in use, or null if nobody is signed in. */
export async function signedInEmail(): Promise<string | null> {
  const response = await fetch("/api/auth/get-session", { cache: "no-store" });
  if (!response.ok) throw new Error("The session couldn't be read.");
  const session = (await response.json()) as { user: { email: string } } | null;
  return session?.user.email ?? null;
}

/** Books and everything made for them stay on the device. */
export async function signOut() {
  const response = await fetch("/api/auth/sign-out", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: "{}",
  });
  if (!response.ok) throw new Error("Not signed out.");
}

/** Browsers inside chat and social apps, where Google refuses to sign anyone in. */
export const isInAppBrowser = (userAgent: string) =>
  /FBAN|FBAV|Instagram|Line\/|Snapchat|Twitter|LinkedInApp|MicroMessenger|; wv\)/.test(userAgent) ||
  // Every real browser on an iPhone says Safari. Apps that show a page inside themselves don't.
  (/iPhone|iPad/.test(userAgent) && !/Safari\//.test(userAgent));

const never = () => () => {};
export const useInAppBrowser = () =>
  useSyncExternalStore(
    never,
    () => isInAppBrowser(navigator.userAgent),
    () => false,
  );
