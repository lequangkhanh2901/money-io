import { sign } from "hono/jwt";

export const accessMaxAge = 15 * 60;
export const refreshMaxAge = 7 * 24 * 60 * 60;

export function issueTokens(
  user: { id: string; role: string },
  accessSecret: string,
  refreshSecret: string,
) {
  const iat = Math.floor(Date.now() / 1000);
  const claims = { sub: user.id, iat };

  return Promise.all([
    sign(
      {
        ...claims,
        token_use: "access",
        role: user.role,
        exp: iat + accessMaxAge,
      },
      accessSecret,
      "HS256",
    ),
    sign(
      {
        ...claims,
        token_use: "refresh",
        jti: crypto.randomUUID(),
        exp: iat + refreshMaxAge,
      },
      refreshSecret,
      "HS256",
    ),
  ]);
}
