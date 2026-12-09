import type { AppType } from "@money-io/api";
import { hc } from "hono/client";

const sessionPaths = new Set(["/api/auth/login", "/api/auth/logout", "/api/auth/me"]);

export const apiClient = hc<AppType>("/", {
  init: { credentials: "same-origin" },
  async fetch(input: RequestInfo | URL, init?: RequestInit) {
    const response = await fetch(input, init);
    if (response.status === 401 && !init?.signal?.aborted && typeof window !== "undefined") {
      const url = input instanceof Request ? input.url : input;
      const location = window.location;
      if (!sessionPaths.has(new URL(url, location.href).pathname) &&
          location.pathname !== "/auth/login") {
        location.replace("/auth/login");
      }
    }
    return response;
  },
});
