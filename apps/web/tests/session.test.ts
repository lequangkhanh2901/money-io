import { createMemoryHistory, createRouter } from "@tanstack/react-router";
import { expect, spyOn, test } from "bun:test";
import { routeTree } from "../src/routeTree.gen";

test("opening a protected page checks the session before entering the layout", async () => {
  const requests: string[] = [];
  const fetchMock = spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    requests.push(String(input));
    return new Response(null, { status: 401 });
  });
  const router = createRouter({
    routeTree,
    history: createMemoryHistory({ initialEntries: ["/users"] }),
    isServer: false,
    origin: "https://money-io.test",
  });

  try {
    expect(requests).toEqual([]);
    await router.load();
    expect(requests[0]).toBe("/api/auth/me");
    expect(router.history.location.pathname).toBe("/auth/login");
  } finally {
    fetchMock.mockRestore();
  }
});

test("opening the login page with an active session redirects to the home page", async () => {
  const fetchMock = spyOn(globalThis, "fetch").mockImplementation(async () =>
    Response.json({ user: { id: "test-user", role: "super_admin" } }),
  );
  const router = createRouter({
    routeTree,
    history: createMemoryHistory({ initialEntries: ["/auth/login"] }),
    isServer: false,
    origin: "https://money-io.test",
  });

  try {
    await router.load();
    expect(fetchMock.mock.calls[0]?.[0]).toBe("/api/auth/me");
    expect(router.history.location.pathname).toBe("/users");
  } finally {
    fetchMock.mockRestore();
  }
});

for (const page of ["/invoices", "/periods"]) {
  test(`${page} redirects signed-out users and loads for signed-in regular users`, async () => {
    let signedIn = false;
    const fetchMock = spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const path = String(input);
      if (path === "/api/auth/me") {
        return signedIn
          ? Response.json({ user: { id: "regular-user", role: "user" } })
          : new Response(null, { status: 401 });
      }
      if (path === (page === "/periods" ? "/api/periods?page=1&limit=20" : "/api/periods")) {
        return Response.json({ periods: [], activePeriod: null, total: 0 });
      }
      if (path.startsWith("/api/invoices?")) return Response.json({ invoices: [], total: 0 });
      throw new Error(`Unexpected request: ${path}`);
    });
    const newRouter = () => createRouter({
      routeTree,
      history: createMemoryHistory({ initialEntries: [page] }),
      isServer: false,
      origin: "https://money-io.test",
    });

    try {
      const signedOutRouter = newRouter();
      await signedOutRouter.load();
      expect(signedOutRouter.history.location.pathname).toBe("/auth/login");

      signedIn = true;
      const signedInRouter = newRouter();
      await signedInRouter.load();
      expect(signedInRouter.state.matches.at(-1)?.routeId).toBe(`/_app${page}`);
      expect(signedInRouter.state.matches.at(-1)?.status).toBe("success");
      expect(signedInRouter.state.matches.at(-1)?.context.currentUser.role).toBe("user");
      expect(fetchMock.mock.calls.some(([input]) => String(input).startsWith("/api/users"))).toBe(false);
    } finally {
      fetchMock.mockRestore();
    }
  });
}
