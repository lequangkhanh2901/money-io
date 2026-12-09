import { createMiddleware } from "hono/factory";
import type { ProtectedEnv } from "../../auth/presentation/middleware";

export type UserListInput = {
  in: { query: { q?: string; status?: string; page?: string; limit?: string } };
  out: { query: { q: string; isActive?: 0 | 1; page: number; limit: number } };
};

export const validateUserList = createMiddleware<ProtectedEnv, "/", UserListInput>(
  async (c, next) => {
    const { q = "", status, page = "1", limit = "20" } = c.req.query();
    const pageNumber = Number(page);
    const pageSize = Number(limit);
    if (
      q.trim().length > 254 ||
      (status !== undefined && status !== "active" && status !== "inactive") ||
      !/^\d+$/.test(page) || !/^\d+$/.test(limit) ||
      !Number.isSafeInteger(pageNumber * pageSize) ||
      pageNumber < 1 || pageSize < 1 || pageSize > 100
    ) {
      return c.json({ error: "Invalid user filters or pagination" }, 400);
    }
    c.req.addValidatedData("query", {
      q: q.trim(),
      isActive: status === undefined ? undefined : status === "active" ? 1 : 0,
      page: pageNumber,
      limit: pageSize,
    } satisfies UserListInput["out"]["query"]);
    await next();
  },
);
