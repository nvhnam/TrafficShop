import { config as dotenvConfig } from "dotenv";

dotenvConfig();

// Signs the cookie-session used by Google OAuth (/profile turns it into a JWT),
// so a guessable key would let anyone forge a login. Production (NODE_ENV or
// any Vercel deployment) refuses to start without a real secret.
const isProduction =
  process.env.NODE_ENV === "production" || Boolean(process.env.VERCEL);

if (!process.env.SESSION_SECRET) {
  if (isProduction) {
    throw new Error("SESSION_SECRET must be set in production");
  }
  console.warn("SESSION_SECRET is not set; using an insecure dev-only key.");
}

export const SESSION_SECRET =
  process.env.SESSION_SECRET || "dev_only_insecure_session_secret";
