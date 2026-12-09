import * as stylex from "@stylexjs/stylex";
import { Link, Outlet, useNavigate } from "@tanstack/react-router";

import { useState } from "react";
import { apiClient } from "../services/api-client";

export function AppLayout() {
  const navigate = useNavigate();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function logout() {
    if (pending) return;
    setPending(true);
    setError("");
    try {
      const response = await apiClient.api.auth.logout.$post();
      if (!response.ok) throw new Error("Logout failed");
      await navigate({ to: "/auth/login", replace: true });
    } catch {
      setError("Could not log out. Please try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div {...stylex.props(styles.layout)}>
      <aside {...stylex.props(styles.sidebar)}>
        <div {...stylex.props(styles.brand)}>Money IO</div>
        <nav aria-label="Modules">
          <Link to="/users" {...stylex.props(styles.link)}>Users</Link>
          <Link to="/invoices" search={{ page: 1 }} {...stylex.props(styles.link)}>Invoices</Link>
          <Link to="/periods" {...stylex.props(styles.link)}>Periods</Link>
        </nav>
        <div {...stylex.props(styles.sidebarFooter)}>
          <button type="button" onClick={logout} disabled={pending} {...stylex.props(styles.logout)}>
            {pending ? "Logging out…" : "Log out"}
          </button>
          {error && <p role="alert">{error}</p>}
        </div>
      </aside>
      <main {...stylex.props(styles.content)}>
        <Outlet />
      </main>
    </div>
  );
}

const styles = stylex.create({
  layout: {
    display: "grid",
    gridTemplateColumns: { default: "224px minmax(0, 1fr)", "@media (max-width: 640px)": "minmax(0, 1fr)" },
    minHeight: "100dvh",
    backgroundColor: "#f3f4ef",
    color: "#202921",
  },
  sidebar: { display: "flex", flexDirection: "column", padding: 24, backgroundColor: "#173d31", color: "#edfae9" },
  brand: { fontSize: 20, fontWeight: 750, marginBlockEnd: 28 },
  link: {
    display: "block",
    padding: "10px 12px",
    borderRadius: 8,
    color: "inherit",
    textDecoration: "none",
    backgroundColor: { default: "transparent", '[data-status="active"]': "#ffffff25", ":hover": "#ffffff18" },
  },
  sidebarFooter: { marginBlockStart: "auto", paddingBlockStart: 24 },
  logout: {
    width: "100%",
    padding: "10px 12px",
    textAlign: "left",
    color: "inherit",
    font: "inherit",
    backgroundColor: { default: "transparent", ":hover": "#ffffff18" },
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: "#ffffff45",
    borderRadius: 8,
    cursor: { default: "pointer", ":disabled": "wait" },
  },
  content: { minWidth: 0, padding: { default: 36, "@media (max-width: 640px)": 16 } },
});
