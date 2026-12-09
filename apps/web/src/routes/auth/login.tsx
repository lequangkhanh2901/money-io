import { createFileRoute, redirect } from "@tanstack/react-router";
import { LoginPage } from "../../features/auth/login-page";

export const Route = createFileRoute("/auth/login")({
  beforeLoad({ context }) {
    if (context.currentUser) throw redirect({ to: "/users", replace: true });
  },
  component: LoginPage,
});
