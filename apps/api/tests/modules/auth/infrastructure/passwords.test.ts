import { expect, test } from "bun:test";
import { verifyPassword } from "../../../../src/modules/auth/infrastructure/passwords";

test("bcrypt verification rejects passwords beyond the 72-byte boundary", async () => {
  const password = "é".repeat(36);
  const hash = await Bun.password.hash(password, {
    algorithm: "bcrypt",
    cost: 10,
  });
  expect(await verifyPassword(password, hash)).toBe(true);
  expect(await verifyPassword(password + "x", hash)).toBe(false);
});
