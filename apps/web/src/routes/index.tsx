import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  beforeLoad({ context }) {
    throw redirect({ to: context.currentUser ? "/users" : "/auth/login", replace: true });
  },
});
