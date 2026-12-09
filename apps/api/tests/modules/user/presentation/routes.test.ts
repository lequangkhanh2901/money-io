import { Database } from "bun:sqlite";
import { expect, test } from "bun:test";
import { sign, verify } from "hono/jwt";
import app from "../../../../src/index";

test("user writes require an active super admin and a valid access cookie", async () => {
  using sqlite = new Database(":memory:");
  const migration = new URL(
    "../../../../migrations/0001_create_users.sql",
    import.meta.url,
  );
  sqlite.exec(await Bun.file(migration).text());
  const id = Bun.randomUUIDv7();
  sqlite
    .query(
      "INSERT INTO users (id, fullname, email, password, role) VALUES (?, ?, ?, ?, ?)",
    )
    .run(id, "Admin", "admin@example.com", "unused", "user");

  const env = {
    JWT_ACCESS_SECRET: "test-access-secret-at-least-32-bytes",
    JWT_REFRESH_SECRET: "test-refresh-secret-at-least-32-bytes",
    DB: {
      prepare(sql: string) {
        return {
          bind: (...values: (string | number)[]) => ({
            all: async () => ({ results: sqlite.query(sql).all(...values) }),
            first: async () => sqlite.query(sql).get(...values),
          }),
        };
      },
    },
  };
  const exp = Math.floor(Date.now() / 1000) + 60;
  const claims = { sub: id, role: "super_admin", token_use: "access", exp };
  const token = await sign(claims, env.JWT_ACCESS_SECRET, "HS256");
  const input = {
    fullname: "Alice",
    email: "alice@example.com",
    password: "test password",
  };
  function request(method: string, path: string, body: object, cookie = "") {
    return app.request(
      path,
      {
        method,
        headers: { "Content-Type": "application/json", Cookie: cookie },
        body: JSON.stringify(body),
      },
      env,
    );
  }
  const users = "/api/users";
  const accessCookie = "access_token=" + token;
  expect((await request("POST", users, input)).status).toBe(401);
  for (const invalid of [
    "invalid.jwt.token",
    await sign({ ...claims, exp: exp - 120 }, env.JWT_ACCESS_SECRET, "HS256"),
    await sign(
      { ...claims, token_use: "refresh" },
      env.JWT_ACCESS_SECRET,
      "HS256",
    ),
  ]) {
    expect(
      (await request("POST", users, input, "access_token=" + invalid)).status,
    ).toBe(401);
  }
  expect((await request("POST", users, input, accessCookie)).status).toBe(403);
  expect(sqlite.query("SELECT count(*) AS count FROM users").get()).toEqual({
    count: 1,
  });

  sqlite.query("UPDATE users SET role = 'super_admin' WHERE id = ?").run(id);
  const created = await request("POST", users, input, accessCookie);
  expect(created.status).toBe(201);
  const { user } = await created.json();
  expect(user).not.toHaveProperty("password");
  expect((await request("POST", users, input, accessCookie)).status).toBe(409);

  expect((await app.request(users, {}, env)).status).toBe(401);
  async function list(query: string) {
    return app.request(users + query, { headers: { Cookie: accessCookie } }, env);
  }
  const firstPage = await list("?limit=1");
  expect(firstPage.status).toBe(200);
  const first = await firstPage.json();
  const second = await (await list("?page=2&limit=1")).json();
  expect(first).toMatchObject({ total: 2, page: 1, limit: 1 });
  expect(second).toMatchObject({ total: 2, page: 2, limit: 1 });
  expect(first.users).toHaveLength(1);
  expect(second.users).toHaveLength(1);
  expect(first.users[0].id).not.toBe(second.users[0].id);
  const filtered = await (await list("?q=ALICE&status=active")).json();
  expect(filtered).toMatchObject({ total: 1, users: [{ email: "alice@example.com" }] });
  expect(filtered.users[0]).not.toHaveProperty("password");
  expect(await (await list("?status=inactive")).json()).toMatchObject({ total: 0, users: [] });
  expect((await list("?page=0")).status).toBe(400);

  const path = users + "/" + user.id;
  const updated = await request(
    "PATCH",
    path,
    { isActive: false },
    accessCookie,
  );
  expect(updated.status).toBe(200);
  expect(await updated.json()).toMatchObject({
    user: { id: user.id, is_active: 0 },
  });

  const refreshClaims = {
    sub: id,
    token_use: "refresh",
    exp,
    jti: crypto.randomUUID(),
  };
  const refresh = await sign(refreshClaims, env.JWT_REFRESH_SECRET, "HS256");
  const refreshCookie = "refresh_token=" + refresh;
  const expiredAccess = await sign(
    { ...claims, exp: exp - 120 },
    env.JWT_ACCESS_SECRET,
    "HS256",
  );
  for (const cookie of [
    refreshCookie,
    "access_token=" + expiredAccess + "; " + refreshCookie,
  ]) {
    const response = await request(
      "PATCH",
      path,
      { fullname: "Alice Updated" },
      cookie,
    );
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    const [access, renewedRefresh] = response.headers.getSetCookie();
    expect(access).toContain("Path=/api;");
    expect(renewedRefresh).toContain("Path=/api;");
    const accessJwt = access.split(";")[0].slice("access_token=".length);
    const refreshJwt = renewedRefresh
      .split(";")[0]
      .slice("refresh_token=".length);
    expect(
      await verify(accessJwt, env.JWT_ACCESS_SECRET, "HS256"),
    ).toMatchObject({
      sub: id,
      role: "super_admin",
      token_use: "access",
    });
    expect(
      (await verify(refreshJwt, env.JWT_REFRESH_SECRET, "HS256")).jti,
    ).not.toBe(refreshClaims.jti);
  }

  const expiredRefresh = await sign(
    { ...refreshClaims, exp: exp - 120 },
    env.JWT_REFRESH_SECRET,
    "HS256",
  );
  for (const cookie of [
    "refresh_token=" + expiredRefresh,
    "refresh_token=" + token,
    "access_token=invalid.jwt.token; " + refreshCookie,
  ]) {
    const response = await request(
      "PATCH",
      path,
      { fullname: "Rejected" },
      cookie,
    );
    expect(response.status).toBe(401);
    expect(response.headers.getSetCookie()).toEqual([]);
  }

  sqlite.query("UPDATE users SET is_active = 0 WHERE id = ?").run(id);
  expect(
    (await request("PATCH", path, { isActive: true }, accessCookie)).status,
  ).toBe(401);
  expect(
    (await request("PATCH", path, { isActive: true }, refreshCookie)).status,
  ).toBe(401);
  expect(
    sqlite
      .query("SELECT fullname, is_active FROM users WHERE id = ?")
      .get(user.id),
  ).toEqual({ fullname: "Alice Updated", is_active: 0 });
});
