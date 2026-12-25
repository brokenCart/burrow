import { betterAuth } from "better-auth";

const DAY = 24 * 60 * 60;

/** Google sign-in without a database. The session lives in an encrypted cookie on the reader's device. */
export const auth = betterAuth({
  socialProviders: {
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID ?? "",
      clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "",
      disableDefaultScope: true,
      scope: ["openid", "email", "profile"],
      // Without a database, user.id is new at every sign-in. Usage is counted by Google's own ID,
      // so that signing in again doesn't reset the limits.
      mapProfileToUser: (profile) => ({ googleId: profile.sub, name: "", image: undefined }),
    },
  },
  user: { additionalFields: { googleId: { type: "string", required: false } } },
  // Profile changes would let a reader swap in another ID and escape their limits.
  disabledPaths: ["/update-user", "/update-session", "/sign-up/email", "/sign-in/email"],
  session: {
    expiresIn: 7 * DAY,
    cookieCache: { enabled: true, maxAge: 7 * DAY, strategy: "jwe", refreshCache: true },
  },
  account: {
    storeStateStrategy: "cookie",
    // Google's tokens aren't needed after sign-in.
    storeAccountCookie: false,
  },
  telemetry: { enabled: false },
});

/** Google's ID for the reader, or undefined if they aren't signed in or the session has expired. */
export async function signedInReader(headers: Headers): Promise<string | undefined> {
  const session = await auth.api.getSession({ headers });
  return session?.user.googleId ?? undefined;
}
