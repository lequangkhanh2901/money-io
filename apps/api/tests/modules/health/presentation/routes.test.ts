import { expect, test } from "bun:test";
import app from "../../../../src/index";

test("GET /api returns the service name", async () => {
  const response = await app.request("/api");

  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ name: "money-io" });
  expect((await app.request("/")).status).toBe(404);
});

test("GET /api/ready runs a read-only D1 probe", async () => {
  const response = await app.request("/api/ready", undefined, {
    DB: {
      prepare(sql: string) {
        expect(sql).toBe("SELECT 1 AS ready");
        return {
          async first(column: string) {
            expect(column).toBe("ready");
            return 1;
          },
        };
      },
    },
  });

  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ status: "ready" });
});

test("GET /api/ready returns 503 when D1 is unavailable", async () => {
  const missing = await app.request("/api/ready");
  expect(missing.status).toBe(503);

  const failing = await app.request("/api/ready", undefined, {
    DB: {
      prepare() {
        return {
          async first() {
            throw new Error("D1 connection failed");
          },
        };
      },
    },
  });

  expect(failing.status).toBe(503);
  expect(await failing.json()).toEqual({ status: "unavailable" });
});
