import { createMiddleware } from "hono/factory";

type LoginCredentials = { email: string; password: string };

export type LoginInput = {
  in: { json: LoginCredentials };
  out: { json: LoginCredentials };
};

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function parseCredentials(body: unknown) {
  if (typeof body !== "object" || body === null) return null;
  if (!("email" in body) || typeof body.email !== "string") return null;
  if (!("password" in body) || typeof body.password !== "string") return null;

  const email = body.email.trim().toLowerCase();
  if (email.length > 254 || !emailPattern.test(email)) return null;
  if (!body.password || body.password.length > 1024) return null;
  return { email, password: body.password };
}

export const validateLogin = createMiddleware<object, string, LoginInput>(
  async (c, next) => {
    c.header("Cache-Control", "no-store");
    const contentType = c.req
      .header("Content-Type")
      ?.split(";")[0]
      .trim()
      .toLowerCase();
    if (contentType !== "application/json") {
      return c.json({ error: "Expected application/json" }, 415);
    }

    const credentials = parseCredentials(await c.req.json().catch(() => null));
    if (!credentials)
      return c.json({ error: "Invalid email or password format" }, 400);

    c.req.addValidatedData("json", credentials);
    await next();
  },
);
