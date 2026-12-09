import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import {
  requireAuthentication,
  requireSuperAdmin,
  type ProtectedEnv,
} from "../../auth/presentation/middleware";
import { handleCreateUser, handleListUsers, handleUpdateUser } from "./handlers";
import { validateUserList } from "./validators";

export const userRoutes = new Hono<ProtectedEnv>()
  .use(
    "*",
    requireAuthentication,
    requireSuperAdmin,
    bodyLimit({ maxSize: 8192 }),
  )
  .get("/", validateUserList, handleListUsers)
  .post("/", handleCreateUser)
  .patch("/:id", handleUpdateUser);
