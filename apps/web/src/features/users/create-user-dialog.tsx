import { Button, Input, Select } from "../../components/form-controls";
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
          <Input name="fullname" autoComplete="off" required />
        </label>
        <label {...stylex.props(styles.label)}>Email
          <Input name="email" type="email" autoComplete="off" required maxLength={254} />
        </label>
        <label {...stylex.props(styles.label)}>Password
          <Input name="password" type="password" autoComplete="new-password" required minLength={6} maxLength={72} />
        </label>
        <label {...stylex.props(styles.label)}>Role
          <Select name="role">
            <option value="user">User</option>
            <option value="super_admin">Super admin</option>
          </Select>
        </label>
        <label><input name="isActive" type="checkbox" defaultChecked /> Active</label>
        {error && <p role="alert" {...stylex.props(styles.error)}>{error}</p>}
        <div {...stylex.props(styles.actions)}>
          <Button disabled={pending} onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={pending} primary>{pending ? "Creating…" : "Create user"}</Button>
        </div>
      </form>
    </dialog>
  );
}
