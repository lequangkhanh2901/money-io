# Repository Guidelines

## Project Structure

This is a TypeScript Hono app with Bun for local development and Cloudflare Workers for deployment. `src/index.ts` defines the routes and exports the app for both runtimes. Route tests live beside the source in `src/index.test.ts`. `package.json` defines dependencies and scripts, `bun.lock` records resolved dependencies, and `wrangler.jsonc` sets the Worker name, entry point, and compatibility date.

## Development Commands

- `bun install --frozen-lockfile` installs the dependencies recorded in the lockfile. Include lockfile changes when updating dependencies.
- `bun run dev` starts the app locally and restarts it when source files change. Use `bun run start` to run it without watch mode.
- `bun test` runs the test suite.
- `bun run deploy` bundles and publishes the Worker through Wrangler. Run it with authenticated Cloudflare access and verify the target account before publishing.

## Coding Style and Testing

Match the existing TypeScript style with two-space indentation, single quotes, and no trailing semicolons. Use descriptive file and function names. Keep shared route code compatible with both runtimes by using Hono and standard Web APIs.

Use Bun's built-in test runner and name test files `*.test.ts`. Exercise routes with `app.request('/')` so tests can run without opening a port. Assert the status and response body for behavior you add or change.

## Commits and Pull Requests

Use short, imperative commit subjects such as `Add health check route`. In pull requests, describe what changed, why it changed, and how you verified it. Link the related issue when one exists and flag any changes to Worker bindings or configuration.

## Local Configuration

Keep credentials in local `.env` or `.dev.vars` files, or configure them as Worker secrets for deployment. Keep secrets out of tracked files, including `wrangler.jsonc`.
