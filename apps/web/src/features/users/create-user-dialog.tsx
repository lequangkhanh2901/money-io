import * as stylex from "@stylexjs/stylex";
import { useEffect, useRef, useState, type SubmitEvent } from "react";
import { apiClient } from "../../services/api-client";
import { styles } from "../management-styles";

export function CreateUserDialog({ onClose, onCreated }: {
  onClose(): void;
  onCreated(): void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    setError("");
    const form = new FormData(event.currentTarget);
    try {
      const response = await apiClient.api.users.$post({
        json: {
          fullname: String(form.get("fullname")),
          email: String(form.get("email")),
          password: String(form.get("password")),
          role: String(form.get("role")),
          isActive: form.has("isActive"),
        },
      });
      if (response.ok) {
        onCreated();
        return;
      }
      const body = await response.json().catch(() => null);
      setError(body && "error" in body && typeof body.error === "string" ? body.error : "Could not create user.");
    } catch {
      setError("Could not create user. Please try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <dialog ref={dialog} aria-labelledby="create-user-title" onCancel={(event) => {
      event.preventDefault();
      if (!pending) onClose();
    }} {...stylex.props(styles.dialog)}>
      <h2 id="create-user-title" {...stylex.props(styles.dialogTitle)}>Create user</h2>
      <form onSubmit={submit} aria-busy={pending} {...stylex.props(styles.form)}>
        <label {...stylex.props(styles.label)}>Full name
          <input name="fullname" autoComplete="off" required {...stylex.props(styles.field)} />
        </label>
        <label {...stylex.props(styles.label)}>Email
          <input name="email" type="email" autoComplete="off" required maxLength={254} {...stylex.props(styles.field)} />
        </label>
        <label {...stylex.props(styles.label)}>Password
          <input name="password" type="password" autoComplete="new-password" required minLength={6} maxLength={72} {...stylex.props(styles.field)} />
        </label>
        <label {...stylex.props(styles.label)}>Role
          <select name="role" {...stylex.props(styles.field)}>
            <option value="user">User</option>
            <option value="super_admin">Super admin</option>
          </select>
        </label>
        <label><input name="isActive" type="checkbox" defaultChecked /> Active</label>
        {error && <p role="alert" {...stylex.props(styles.error)}>{error}</p>}
        <div {...stylex.props(styles.actions)}>
          <button type="button" disabled={pending} onClick={onClose} {...stylex.props(styles.button)}>Cancel</button>
          <button type="submit" disabled={pending} {...stylex.props(styles.button, styles.primary)}>{pending ? "Creating…" : "Create user"}</button>
        </div>
      </form>
    </dialog>
  );
}
