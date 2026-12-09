import { Hono } from "hono";
import { checkReadiness } from "../application/check-readiness";

export function createHealthRoutes<Bindings extends object>(
  probeDatabase: (bindings: Bindings | undefined) => Promise<boolean>,
) {
  return new Hono<{ Bindings: Bindings }>()
    .get("/", (c) => c.json({ name: "money-io" }))
    .get("/ready", async (c) => {
      const ready = await checkReadiness(() => probeDatabase(c.env));
      return c.json(
        { status: ready ? "ready" : "unavailable" },
        ready ? 200 : 503,
      );
    });
}
