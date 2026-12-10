import * as stylex from "@stylexjs/stylex";
import { Link, Outlet, useNavigate } from "@tanstack/react-router";

import { useEffect, useRef, useState } from "react";
import { apiClient } from "../services/api-client";

export function AppLayout() {
  const navigate = useNavigate();
  const drawer = useRef<HTMLDialogElement>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const desktop = window.matchMedia("(width > 640px)");
    function closeOnDesktop(event: MediaQueryListEvent) {
      if (event.matches) drawer.current?.close();
    }
    desktop.addEventListener("change", closeOnDesktop);
    return () => desktop.removeEventListener("change", closeOnDesktop);
  }, []);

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

  function closeMenu() {
    drawer.current?.close();
  }

  const navigation = (
    <>
      <nav aria-label="Modules">
        <Link to="/users" onClick={closeMenu} {...stylex.props(styles.link)}>Users</Link>
        <Link to="/invoices" search={{ page: 1 }} onClick={closeMenu} {...stylex.props(styles.link)}>Invoices</Link>
        <Link to="/periods" onClick={closeMenu} {...stylex.props(styles.link)}>Periods</Link>
      </nav>
      <div {...stylex.props(styles.sidebarFooter)}>
        <button type="button" onClick={logout} disabled={pending} {...stylex.props(styles.control, styles.logout)}>
          {pending ? "Logging out…" : "Log out"}
        </button>
        {error && <p role="alert">{error}</p>}
      </div>
    </>
  );

  return (
    <div {...stylex.props(styles.layout)}>
      <header {...stylex.props(styles.mobileHeader)}>
        <button type="button" aria-haspopup="dialog" aria-controls="mobile-navigation"
          onClick={() => drawer.current?.showModal()} {...stylex.props(styles.control)}>
          Menu
        </button>
        <span {...stylex.props(styles.brand)}>Money IO</span>
      </header>
      <aside {...stylex.props(styles.sidebar, styles.desktopSidebar)}>
        <div {...stylex.props(styles.brand, styles.sidebarBrand)}>Money IO</div>
        {navigation}
      </aside>
      <dialog ref={drawer} id="mobile-navigation" aria-label="Navigation"
        onClick={event => {
          if (event.target === event.currentTarget) closeMenu();
        }} {...stylex.props(styles.drawer)}>
        <div {...stylex.props(styles.sidebar, styles.drawerContent)}>
          <div {...stylex.props(styles.drawerHeader)}>
            <span {...stylex.props(styles.brand)}>Money IO</span>
            <button type="button" onClick={closeMenu} {...stylex.props(styles.control)}>Close menu</button>
          </div>
          {navigation}
        </div>
      </dialog>
      <main {...stylex.props(styles.content)}>
        <Outlet />
      </main>
    </div>
  );
}

const slideIn = stylex.keyframes({
  from: { transform: "translateX(-100%)" },
  to: { transform: "translateX(0)" },
});

const styles = stylex.create({
  layout: {
    display: "grid",
    gridTemplateColumns: { default: "224px minmax(0, 1fr)", "@media (max-width: 640px)": "minmax(0, 1fr)" },
    minHeight: "100dvh",
    gridTemplateRows: { default: "1fr", "@media (max-width: 640px)": "auto 1fr" },
    backgroundColor: "#f3f4ef",
    color: "#202921",
  },
  sidebar: {
    display: "flex",
    flexDirection: "column",
    padding: 24,
    backgroundColor: "#173d31",
    color: "#edfae9",
  },
  desktopSidebar: { display: { default: "flex", "@media (max-width: 640px)": "none" } },
  brand: { fontSize: 20, fontWeight: 750 },
  sidebarBrand: { marginBlockEnd: 28 },
  mobileHeader: {
    display: { default: "none", "@media (max-width: 640px)": "flex" },
    position: "sticky",
    top: 0,
    zIndex: 1,
    alignItems: "center",
    gap: 12,
    padding: "8px 16px",
    backgroundColor: "#173d31",
    color: "#edfae9",
  },
  drawer: {
    position: "fixed",
    inset: "0 auto 0 0",
    margin: 0,
    padding: 0,
    borderWidth: 0,
    width: "min(280px, 85vw)",
    height: "100dvh",
    maxHeight: "none",
    overscrollBehavior: "contain",
    backgroundColor: { default: "#173d31", "::backdrop": "#0008" },
    animationName: { default: slideIn, "@media (prefers-reduced-motion: reduce)": "none" },
    animationDuration: "180ms",
    animationTimingFunction: "ease-out",
  },
  drawerContent: { minHeight: "100%", padding: 16 },
  drawerHeader: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    marginBlockEnd: 16,
  },
  link: {
    display: "block",
    padding: "10px 12px",
    minHeight: 44,
    borderRadius: 8,
    color: "inherit",
    textDecoration: "none",
    backgroundColor: { default: "transparent", '[data-status="active"]': "#ffffff25", ":hover": "#ffffff18" },
  },
  sidebarFooter: { marginBlockStart: "auto", paddingBlockStart: 24 },
  control: {
    minHeight: { default: 44, "@media (max-width: 640px)": 36 },
    padding: { default: "10px 12px", "@media (max-width: 640px)": "6px 10px" },
    color: "inherit",
    font: "inherit",
    backgroundColor: { default: "transparent", ":hover": "#ffffff18" },
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: "#ffffff45",
    borderRadius: 8,
    cursor: { default: "pointer", ":disabled": "wait" },
  },
  logout: { width: "100%", textAlign: "left" },
  content: { minWidth: 0, padding: { default: 36, "@media (max-width: 640px)": 16 } },
});
