import { getDemoAuthConfig } from "@/lib/config";

/**
 * Temporary demo gate — replace with Cognito / IdP before wider share.
 * Credentials only from env (BACKOFFICE_DEMO_EMAIL / PASSWORD).
 */

export const AUTH_COOKIE = "acplus_backoffice_session";

export function isValidDemoCredentials(email: string, password: string) {
  const { email: expectedEmail, password: expectedPassword } =
    getDemoAuthConfig();
  if (!expectedEmail || !expectedPassword) return false;
  return (
    email.trim().toLowerCase() === expectedEmail &&
    password === expectedPassword
  );
}
