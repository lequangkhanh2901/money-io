import type { Context } from "hono";
import { login } from "../application/login";
import { verifyPassword } from "../infrastructure/passwords";
import { clearSessionCookies, setSessionCookies } from "./session-cookies";
import { findUserByEmail, type UserDatabase } from "../../user";
import type { LoginInput } from "./validators";
import type { ProtectedEnv } from "./middleware";

export type AuthBindings = {
  DB?: UserDatabase;
  JWT_ACCESS_SECRET?: string;
  JWT_REFRESH_SECRET?: string;
};

export async function handleLogin(
  c: Context<{ Bindings: AuthBindings }, string, LoginInput>,
) {
  const credentials = c.req.valid("json");

  const { DB, JWT_ACCESS_SECRET, JWT_REFRESH_SECRET } = c.env ?? {};

  if (
    !DB ||
    !JWT_ACCESS_SECRET ||
    !JWT_REFRESH_SECRET ||
    JWT_ACCESS_SECRET.length < 32 ||
    JWT_REFRESH_SECRET.length < 32 ||
    JWT_ACCESS_SECRET === JWT_REFRESH_SECRET
  ) {
    return c.json({ error: "Authentication unavailable" }, 503);
  }

  const user = await login(credentials.email, credentials.password, {
    findUser: (email) => findUserByEmail(DB, email),
    verifyPassword,
  });
  if (!user) return c.json({ error: "Invalid email or password" }, 401);

  await setSessionCookies(c, user, JWT_ACCESS_SECRET, JWT_REFRESH_SECRET);
  return c.json({ user }, 200);
}

export function handleMe(c: Context<ProtectedEnv>) {
  c.header("Cache-Control", "no-store");
  return c.json({ user: c.get("authenticatedUser") }, 200);
}

export function handleLogout(c: Context) {
  clearSessionCookies(c);
  return c.body(null, 204);
}
