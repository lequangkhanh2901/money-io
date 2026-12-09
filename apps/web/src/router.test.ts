import { expect, test } from "bun:test";
import { router } from "./router";

test("the home URL matches the index route", () => {
  expect(router.matchRoutes("/").at(-1)?.routeId).toBe("/");
});

test("the login URL matches the auth login route", () => {
  expect(router.matchRoutes("/auth/login").at(-1)?.routeId).toBe("/auth/login");
});

test("the users page is nested in the app layout", () => {
  const matches = router.matchRoutes("/users");
  expect(matches.at(-2)?.routeId).toBe("/_app");
  expect(matches.at(-1)?.routeId).toBe("/_app/users");
});
