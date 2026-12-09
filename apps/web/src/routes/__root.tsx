import { createRootRoute, useRouter } from "@tanstack/react-router";
import { apiClient } from "../services/api-client";

export const Route = createRootRoute({
  async beforeLoad({ abortController }) {
    const response = await apiClient.api.auth.me.$get(undefined, {
      init: { signal: abortController.signal },
    });
    const status: number = response.status;
    if (status === 401) return { currentUser: null };
    if (!response.ok) throw new Error("Could not check your session.");
    const { user } = await response.json();
    return { currentUser: user };
  },
  errorComponent: SessionError,
});

function SessionError() {
  const router = useRouter();
  return (
    <main>
      <p role="alert">Could not load the app. Please try again.</p>
      <button type="button" onClick={() => void router.invalidate()}>Retry</button>
    </main>
  );
}
