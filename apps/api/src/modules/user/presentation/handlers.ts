import type { Context } from "hono";
import type { ProtectedEnv } from "../../auth/presentation/middleware";
import { createUser, InvalidUserInput, listUsers, updateUser } from "..";
import type { UserListInput } from "./validators";

async function readUserInput(c: Context<ProtectedEnv>) {
  if (
    c.req.header("Content-Type")?.split(";")[0].trim().toLowerCase() !==
    "application/json"
  ) {
    return c.json({ error: "Expected application/json" }, 415);
  }
  const body: unknown = await c.req.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return c.json({ error: "Invalid user data" }, 400);
  }
  const { fullname, email, password, role, isActive } = body as Record<
    string,
    unknown
  >;
  if (
    (fullname !== undefined && typeof fullname !== "string") ||
    (email !== undefined && typeof email !== "string") ||
    (password !== undefined && typeof password !== "string") ||
    (role !== undefined && typeof role !== "string") ||
    (isActive !== undefined && typeof isActive !== "boolean")
  ) {
    return c.json({ error: "Invalid user data" }, 400);
  }
  return { fullname, email, password, role, isActive };
}

function handleWriteError(c: Context<ProtectedEnv>, error: unknown) {
  if (error instanceof InvalidUserInput)
    return c.json({ error: error.message }, 400);
  if (
    error instanceof Error &&
    /UNIQUE constraint failed: users\.email\b/.test(error.message)
  ) {
    return c.json({ error: "Email already in use" }, 409);
  }
  throw error;
}

export async function handleCreateUser(c: Context<ProtectedEnv>) {
  const input = await readUserInput(c);
  if (input instanceof Response) return input;
  const { fullname, email, password } = input;
  if (fullname === undefined || email === undefined || password === undefined) {
    return c.json(
      { error: "Full name, email, and password are required" },
      400,
    );
  }
  try {
    const user = await createUser(c.env.DB!, {
      ...input,
      fullname,
      email,
      password,
    });
    return c.json({ user }, 201);
  } catch (error) {
    return handleWriteError(c, error);
  }
}

export async function handleUpdateUser(c: Context<ProtectedEnv, "/:id">) {
  const input = await readUserInput(c);
  if (input instanceof Response) return input;
  if (Object.values(input).every((value) => value === undefined)) {
    return c.json({ error: "Supply at least one user field" }, 400);
  }
  try {
    const user = await updateUser(c.env.DB!, c.req.param("id"), input);
    if (!user) return c.json({ error: "User not found" }, 404);
    return c.json({ user }, 200);
  } catch (error) {
    return handleWriteError(c, error);
  }
}

export async function handleListUsers(c: Context<ProtectedEnv, "/", UserListInput>) {
  c.header("Cache-Control", "no-store");
  return c.json(await listUsers(c.env.DB!, c.req.valid("query")), 200);
}
