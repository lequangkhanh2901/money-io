import { Database } from "bun:sqlite";
import { expect, test } from "bun:test";
import { verifyPassword } from "../../../../src/modules/auth/infrastructure/passwords";
import {
  createUser,
  findUserByEmail,
  updateUser,
} from "../../../../src/modules/user";

test("creates users and updates supplied fields with a login-compatible password hash", async () => {
  using sqlite = new Database(":memory:");
  const migration = new URL(
    "../../../../migrations/0001_create_users.sql",
    import.meta.url,
  );
  sqlite.exec(await Bun.file(migration).text());
  const db = {
    prepare(sql: string) {
      return {
        bind: (...values: (string | number)[]) => ({
          all: async <T>() => ({
            results: sqlite.query<T, (string | number)[]>(sql).all(...values),
          }),
          first: async <T>() =>
            sqlite.query<T, (string | number)[]>(sql).get(...values),
        }),
      };
    },
  };

  const user = await createUser(db, {
    fullname: " Alice ",
    email: " ALICE@example.com ",
    password: "initial password",
  });
  expect(user).toMatchObject({
    fullname: "Alice",
    email: "alice@example.com",
    is_active: 1,
    role: "user",
  });
  expect(user).not.toHaveProperty("password");
  expect(user.id).toMatch(
    /^[\da-f]{8}-[\da-f]{4}-7[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/,
  );
  const initial = await findUserByEmail(db, user.email);
  expect(await verifyPassword("initial password", initial?.password)).toBe(
    true,
  );

  sqlite
    .query("UPDATE users SET updated_at = ? WHERE id = ?")
    .run("2000-01-01T00:00:00.000Z", user.id);
  const updated = await updateUser(db, user.id, {
    isActive: false,
    password: "changed password",
  });
  expect(updated).toMatchObject({
    id: user.id,
    email: user.email,
    is_active: 0,
  });
  expect(updated?.updated_at).not.toBe("2000-01-01T00:00:00.000Z");
  const stored = await findUserByEmail(db, user.email);
  expect(await verifyPassword("changed password", stored?.password)).toBe(true);
  expect(await updateUser(db, "missing-id", { fullname: "Other" })).toBeNull();

  await expect(
    updateUser(db, user.id, { fullname: "Other", password: "é".repeat(37) }),
  ).rejects.toThrow();
  expect(await findUserByEmail(db, user.email)).toEqual(stored);
});
