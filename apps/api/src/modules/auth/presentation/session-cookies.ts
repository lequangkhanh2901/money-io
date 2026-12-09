import type { Context } from "hono";
import { deleteCookie, setCookie } from "hono/cookie";
import {
  accessMaxAge,
  issueTokens,
  refreshMaxAge,
} from "../infrastructure/tokens";

const options = { httpOnly: true, secure: true, sameSite: "Lax" } as const;

export async function setSessionCookies(
  c: Context,
  user: { id: string; role: string },
  accessSecret: string,
  refreshSecret: string,
) {
  const [accessToken, refreshToken] = await issueTokens(
    user,
    accessSecret,
    refreshSecret,
  );
  c.header("Cache-Control", "no-store");
  setCookie(c, "access_token", accessToken, {
    ...options,
    path: "/api",
    maxAge: accessMaxAge,
  });
  setCookie(c, "refresh_token", refreshToken, {
    ...options,
    path: "/api",
    maxAge: refreshMaxAge,
  });
  // Expire the old cookie so it cannot shadow the new one under /api/auth.
  clearLegacyRefreshCookie(c);
}

function clearLegacyRefreshCookie(c: Context) {
  deleteCookie(c, "refresh_token", { ...options, path: "/api/auth" });
}

export function clearSessionCookies(c: Context) {
  c.header("Cache-Control", "no-store");
  deleteCookie(c, "access_token", { ...options, path: "/api" });
  deleteCookie(c, "refresh_token", { ...options, path: "/api" });
  clearLegacyRefreshCookie(c);
}
