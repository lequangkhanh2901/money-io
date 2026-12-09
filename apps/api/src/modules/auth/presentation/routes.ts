import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { handleLogin, handleLogout, handleMe } from "./handlers";
import { requireAuthentication, type ProtectedEnv } from "./middleware";
import { validateLogin } from "./validators";

export const authRoutes = new Hono<ProtectedEnv>()
  .post(
    "/login",
    bodyLimit({
      maxSize: 8192,
      onError: (c) => c.json({ error: "Request body too large" }, 413),
    }),
    validateLogin,
    handleLogin,
  )
  .post("/logout", handleLogout)
  .use("*", requireAuthentication)
  .get("/me", handleMe);
