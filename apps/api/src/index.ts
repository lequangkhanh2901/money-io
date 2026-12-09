import { Hono } from "hono";
import type { AuthBindings } from "./modules/auth/presentation/handlers";
import { authRoutes } from "./modules/auth/presentation/routes";
import { probeD1, type D1Binding } from "./modules/health/infrastructure/d1";
import { createHealthRoutes } from "./modules/health/presentation/routes";

import { userRoutes } from "./modules/user/presentation/routes";
import { periodRoutes } from "./modules/period/presentation/routes";
import { invoiceRoutes } from "./modules/invoice/presentation/routes";

type Bindings = AuthBindings & { DB?: D1Binding };

const healthRoutes = createHealthRoutes<Bindings>((env) => probeD1(env?.DB));

const app = new Hono<{ Bindings: Bindings }>()
  .basePath("/api")
  .route("/", healthRoutes)
  .route("/auth", authRoutes)
  .route("/users", userRoutes)
  .route("/periods", periodRoutes)
  .route("/invoices", invoiceRoutes);

export type AppType = typeof app;
export default app;
