import { createFileRoute, redirect } from "@tanstack/react-router";
import { AppLayout } from "../layouts/app-layout";

export const Route = createFileRoute("/_app")({
  beforeLoad({ context }) {
    if (!context.currentUser) throw redirect({ to: "/auth/login", replace: true });
  },
  component: AppLayout,
});
