import { Database } from "bun:sqlite";
import { afterAll, beforeAll, expect, test } from "bun:test";
import { sign, verify } from "hono/jwt";
import app from "../../../../src/index";

const db = new Database(":memory:");
const userId = Bun.randomUUIDv7();
beforeAll(async () => {
  db.exec(
    await Bun.file(
      new URL("../../../../migrations/0001_create_users.sql", import.meta.url),
    ).text(),
  );
  const hash = await Bun.password.hash("correct test password", {
    algorithm: "bcrypt",
    cost: 10,
  });
  const insert = db.query(
    "INSERT INTO users (id, fullname, email, password, is_active) VALUES (?, ?, ?, ?, ?)",
  );
  insert.run(userId, "Alice", "alice@example.com", hash, 1);
  insert.run(Bun.randomUUIDv7(), "Inactive", "inactive@example.com", hash, 0);
});
afterAll(() => db.close());

const env = {
  DB: {
    prepare(sql: string) {
      return {
        bind: (email: string) => ({
          first: async () => db.query(sql).get(email),
        }),
      };
    },
  },
  JWT_ACCESS_SECRET: "test-access-secret-at-least-32-bytes",
  JWT_REFRESH_SECRET: "test-refresh-secret-at-least-32-bytes",
};

function login(email: string, password: string) {
  return app.request(
    "https://money-io.test/api/auth/login",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    },
    env,
  );
}

test("valid login sets two secure JWT cookies", async () => {
  const response = await login(" ALICE@example.com ", "correct test password");
  expect(response.status).toBe(200);
  expect(response.headers.get("Cache-Control")).toBe("no-store");
  expect(await response.json()).toEqual({
    user: {
      id: userId,
      fullname: "Alice",
      email: "alice@example.com",
      role: "user",
    },
  });

  const cookies = response.headers.getSetCookie();
  expect(cookies).toHaveLength(3);
  expect(cookies[2]).toContain("Path=/api/auth");
  expect(cookies[2]).toContain("Max-Age=0");
  for (const [index, name, secret, path, maxAge] of [
    [0, "access", env.JWT_ACCESS_SECRET, "/api", 900],
    [1, "refresh", env.JWT_REFRESH_SECRET, "/api", 604800],
  ] as const) {
    const [assignment, ...attributes] = cookies[index].split("; ");
    expect(assignment.startsWith(name + "_token=")).toBe(true);
    expect(attributes).toEqual(
      expect.arrayContaining([
        "Path=" + path,
        "Max-Age=" + maxAge,
        "HttpOnly",
        "Secure",
        "SameSite=Lax",
      ]),
    );
    const token = assignment.slice(assignment.indexOf("=") + 1);
    const claims = await verify(token, secret, "HS256");
    expect(claims).toMatchObject({ sub: userId, token_use: name });
    expect(Number(claims.exp) - Number(claims.iat)).toBe(maxAge);
  }
});

test("invalid, inactive, and unknown credentials get the same response", async () => {
  for (const [email, password] of [
    ["alice@example.com", "wrong password"],
    ["inactive@example.com", "correct test password"],
    ["unknown@example.com", "correct test password"],
  ]) {
    const response = await login(email, password);
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({
      error: "Invalid email or password",
    });
    expect(response.headers.getSetCookie()).toEqual([]);
  }
});

test("login rejects malformed input before accessing D1", async () => {
  const response = await login("invalid", "password");
  expect(response.status).toBe(400);
  expect(response.headers.getSetCookie()).toEqual([]);
});

test("GET /api/auth/me returns the signed-in user profile", async () => {
  const exp = Math.floor(Date.now() / 1000) + 60;
  const token = await sign(
    { sub: userId, token_use: "access", exp },
    env.JWT_ACCESS_SECRET,
    "HS256",
  );
  const request = (cookie?: string) =>
    app.request(
      "/api/auth/me",
      { headers: cookie ? { Cookie: cookie } : {} },
      env,
    );

  expect((await request()).status).toBe(401);
  expect((await request("access_token=" + token)).status).toBe(200);

  const refresh = await sign(
    { sub: userId, token_use: "refresh", exp },
    env.JWT_REFRESH_SECRET,
    "HS256",
  );
  const response = await request("refresh_token=" + refresh);
  expect(response.status).toBe(200);
  expect(response.headers.get("Cache-Control")).toBe("no-store");
  expect(
    response.headers
      .getSetCookie()
      .some((cookie) => cookie.startsWith("access_token=")),
  ).toBe(true);
  expect(await response.json()).toEqual({
    user: {
      id: userId,
      fullname: "Alice",
      email: "alice@example.com",
      is_active: 1,
      role: "user",
      created_at: expect.any(String),
      updated_at: expect.any(String),
    },
  });
});

test("logout expires both session cookies and the legacy refresh cookie", async () => {
  const response = await app.request("/api/auth/logout", { method: "POST" });
  expect(response.status).toBe(204);
  expect(response.headers.get("Cache-Control")).toBe("no-store");
  const cookies = response.headers.getSetCookie();
  expect(cookies).toHaveLength(3);
  for (const [index, name, path] of [
    [0, "access_token", "/api"],
    [1, "refresh_token", "/api"],
    [2, "refresh_token", "/api/auth"],
  ] as const) {
    expect(cookies[index]).toStartWith(name + "=;");
    expect(cookies[index]).toContain("Path=" + path + ";");
    expect(cookies[index]).toContain("Max-Age=0");
  }
});
