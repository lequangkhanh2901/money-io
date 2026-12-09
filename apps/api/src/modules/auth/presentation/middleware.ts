import { getCookie } from "hono/cookie";
import { createMiddleware } from "hono/factory";
import { verify } from "hono/jwt";
import { findUserById, type User } from "../../user";
import type { AuthBindings } from "./handlers";
import { setSessionCookies } from "./session-cookies";

export type ProtectedEnv = {
  Bindings: AuthBindings;
  Variables: { authenticatedUser: User };
};

export const requireAuthentication = createMiddleware<ProtectedEnv>(
  async (c, next) => {
    const token = getCookie(c, "access_token");
    const refreshToken = getCookie(c, "refresh_token");
    if (!token && !refreshToken)
      return c.json({ error: "Authentication required" }, 401);

    const { DB, JWT_ACCESS_SECRET, JWT_REFRESH_SECRET } = c.env ?? {};
    if (!DB || !JWT_ACCESS_SECRET || JWT_ACCESS_SECRET.length < 32) {
      return c.json({ error: "Authentication unavailable" }, 503);
    }

    let userId: string | undefined;
    let refreshRequired = true;
    if (token) {
      // Verify the signature before judging whether the access token can be refreshed.
      const claims = await verify(token, JWT_ACCESS_SECRET, {
        alg: "HS256",
        exp: false,
      }).catch(() => null);
      if (
        claims?.token_use !== "access" ||
        typeof claims.sub !== "string" ||
        typeof claims.exp !== "number" ||
        !Number.isFinite(claims.exp)
      ) {
        return c.json({ error: "Authentication required" }, 401);
      }
      userId = claims.sub;
      refreshRequired = claims.exp <= Math.floor(Date.now() / 1000);
    }

    if (refreshRequired) {
      if (!refreshToken)
        return c.json({ error: "Authentication required" }, 401);
      if (
        !JWT_REFRESH_SECRET ||
        JWT_REFRESH_SECRET.length < 32 ||
        JWT_REFRESH_SECRET === JWT_ACCESS_SECRET
      ) {
        return c.json({ error: "Authentication unavailable" }, 503);
      }
      const claims = await verify(
        refreshToken,
        JWT_REFRESH_SECRET,
        "HS256",
      ).catch(() => null);
      if (
        claims?.token_use !== "refresh" ||
        typeof claims.sub !== "string" ||
        typeof claims.exp !== "number" ||
        (userId !== undefined && userId !== claims.sub)
      ) {
        return c.json({ error: "Authentication required" }, 401);
      }
      userId = claims.sub;
    }

    if (!userId) return c.json({ error: "Authentication required" }, 401);
    const user = await findUserById(DB, userId);
    if (!user?.is_active)
      return c.json({ error: "Authentication required" }, 401);

    if (refreshRequired && JWT_REFRESH_SECRET) {
      await setSessionCookies(c, user, JWT_ACCESS_SECRET, JWT_REFRESH_SECRET);
    }
    c.set("authenticatedUser", user);
    await next();
  },
);

export const requireSuperAdmin = createMiddleware<ProtectedEnv>(
  async (c, next) => {
    const user = c.get("authenticatedUser");
    if (!user) return c.json({ error: "Authentication required" }, 401);
    if (user.role !== "super_admin") return c.json({ error: "Forbidden" }, 403);
    await next();
  },
);
