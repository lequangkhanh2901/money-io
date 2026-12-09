# API authentication

`POST /api/auth/login` accepts JSON with `email` and `password`. A successful login returns the public user fields and sets `access_token` (15 minutes) and `refresh_token` (7 days) as Secure, HttpOnly, SameSite=Lax cookies. Use HTTPS outside localhost.

## Set up development

From the repository root, add two different secrets to the gitignored `.dev.vars` file as `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET`. Generate each value separately with `openssl rand -hex 32`. For a deployed Worker, set the same keys with `bunx wrangler secret put <KEY>`.

Choose the database before applying the migration.

- Local SQLite copy. Run `bunx wrangler d1 migrations apply money-io-dev --local` and start the API with `bun run dev:d1 --local`.
- Hosted development database. Run `bunx wrangler d1 migrations apply money-io-dev --remote` and start the API with `bun run dev:d1`.

## Create a user

Generate a one-time SQL insert from a password supplied on stdin. This zsh example writes a UUIDv7 and salted bcrypt hash from `Bun.password.hash()` to a temporary file. Use the same D1 target you selected above.

```zsh
seed_file=$(mktemp)
read -rs 'seed_password?New password (15+ characters, at most 72 UTF-8 bytes): '
if printf '%s' "$seed_password" |
  bun apps/api/scripts/create-user-sql.ts "Example User" user@example.com > "$seed_file"; then
  bunx wrangler d1 execute money-io-dev --local --file "$seed_file"
fi
unset seed_password
rm -f "$seed_file"
```

The refresh cookie is issued at login. Clients currently sign in again after the access token expires.
