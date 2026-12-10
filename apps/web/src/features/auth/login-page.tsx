import * as stylex from "@stylexjs/stylex";
import { useNavigate } from "@tanstack/react-router";
import { useState, type SubmitEvent } from "react";
import { apiClient } from "../../services/api-client";

export function LoginPage() {
  const navigate = useNavigate();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;

    const form = new FormData(event.currentTarget);
    const email = form.get("email");
    const password = form.get("password");
    if (typeof email !== "string" || typeof password !== "string") return;

    setError("");
    setPending(true);

    try {
      const response = await apiClient.api.auth.login.$post({
        json: { email, password },
      });

      if (response.ok) {
        await navigate({ to: "/users", replace: true });
      } else if (response.status === 401) {
        setError("The email or password is incorrect.");
      } else {
        setError("Could not sign in. Please try again.");
      }
    } catch {
      setError("Could not sign in. Please try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <main {...stylex.props(styles.page)}>
      <div {...stylex.props(styles.panel)}>
        <aside {...stylex.props(styles.brand)}>
          <p {...stylex.props(styles.brandName)}>Money IO</p>
          <p {...stylex.props(styles.tagline)}>
            Keep track of your daily expenses.
          </p>
        </aside>

        <section
          aria-labelledby="login-title"
          {...stylex.props(styles.content)}
        >
          <h1 id="login-title" {...stylex.props(styles.title)}>
            Sign in
          </h1>
          <form
            onSubmit={submit}
            aria-busy={pending}
            {...stylex.props(styles.form)}
          >
            <label {...stylex.props(styles.label)}>
              Email
              <input
                name="email"
                type="email"
                autoComplete="username"
                required
                maxLength={254}
                {...stylex.props(styles.input)}
              />
            </label>
            <label {...stylex.props(styles.label)}>
              Password
              <input
                name="password"
                type="password"
                autoComplete="current-password"
                required
                maxLength={1024}
                {...stylex.props(styles.input)}
              />
            </label>
            {error && (
              <p role="alert" {...stylex.props(styles.error)}>
                {error}
              </p>
            )}
            <button
              type="submit"
              disabled={pending}
              {...stylex.props(styles.button)}
            >
              {pending ? "Signing in…" : "Sign in"}
            </button>
          </form>
        </section>
      </div>
    </main>
  );
}

const styles = stylex.create({
  page: {
    display: "grid",
    placeItems: "center",
    minHeight: "100dvh",
    padding: { default: 32, "@media (max-width: 600px)": 16 },
    backgroundColor: "#eaece5",
    color: "#202921",
  },
  panel: {
    width: "100%",
    maxWidth: 860,
    display: "grid",
    gridTemplateColumns: {
      default: "0.95fr 1.05fr",
      "@media (max-width: 740px)": "1fr",
    },
    borderRadius: 24,
    overflow: "hidden",
    backgroundColor: "#fcfbf7",
    boxShadow: "0 16px 56px #20382e14",
  },
  brand: {
    display: "flex",
    flexDirection: "column",
    justifyContent: "space-between",
    gap: { default: 96, "@media (max-width: 740px)": 20 },
    padding: { default: 44, "@media (max-width: 600px)": 28 },
    backgroundColor: "#173d31",
    color: "#edfae9",
  },
  brandName: {
    margin: 0,
    fontSize: 17,
    fontWeight: 750,
    letterSpacing: "-0.03em",
  },
  tagline: {
    margin: 0,
    maxWidth: "12ch",
    fontFamily: "Georgia, serif",
    fontSize: "clamp(30px, 5vw, 48px)",
    lineHeight: 1.08,
    letterSpacing: "-0.045em",
  },
  content: {
    padding: { default: "56px 52px", "@media (max-width: 600px)": "32px 28px" },
  },
  title: {
    marginBlockStart: 0,
    marginBlockEnd: 28,
    fontSize: 36,
    lineHeight: 1.1,
    letterSpacing: "-0.05em",
  },
  form: {
    display: "grid",
    gap: 18,
  },
  label: {
    display: "grid",
    gap: 8,
    fontSize: 14,
    fontWeight: 650,
  },
  input: {
    width: "100%",
    minWidth: 0,
    minHeight: 48,
    paddingInline: 13,
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: "#b8c1b7",
    borderRadius: 9,
    backgroundColor: "#fff",
    color: "#202921",
    fontFamily: "inherit",
    fontSize: 16,
    outlineColor: { default: "transparent", ":focus-visible": "#287656" },
    outlineStyle: "solid",
    outlineWidth: 2,
    outlineOffset: 2,
  },
  button: {
    minHeight: { default: 48, "@media (max-width: 640px)": 40 },
    marginBlockStart: 4,
    borderWidth: 0,
    borderRadius: 9,
    color: "#fff",
    backgroundColor: {
      default: "#205441",
      ":hover": "#173d31",
      ":disabled": "#49665b",
    },
    cursor: { default: "pointer", ":disabled": "wait" },
    fontFamily: "inherit",
    fontSize: 15,
    fontWeight: 700,
    outlineColor: { default: "transparent", ":focus-visible": "#287656" },
    outlineStyle: "solid",
    outlineWidth: 2,
    outlineOffset: 3,
  },
  error: {
    margin: 0,
    color: "#9a2525",
    fontSize: 14,
  },
});
