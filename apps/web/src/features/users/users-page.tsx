import * as stylex from "@stylexjs/stylex";
import type { InferResponseType } from "hono/client";
import { useEffect, useState, type SubmitEvent } from "react";
import { apiClient } from "../../services/api-client";
import { CreateUserDialog } from "./create-user-dialog";
import { styles } from "../management-styles";

const listUsers = apiClient.api.users.$get;
type UserList = InferResponseType<typeof listUsers, 200>;
const pageSize = 20;

export function UsersPage() {
  const [filters, setFilters] = useState({ q: "", status: "", page: 1 });
  const [list, setList] = useState<UserList | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [canCreate, setCanCreate] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const { page } = filters;

  useEffect(() => {
    const { q, status, page } = filters;
    const controller = new AbortController();
    async function load() {
      setLoading(true);
      setError("");
      try {
        const response = await listUsers({
          query: { q, status: status || undefined, page: String(page), limit: String(pageSize) },
        }, { init: { signal: controller.signal } });
        if (controller.signal.aborted) return;
        const responseStatus: number = response.status;
        if (responseStatus === 403) {
          setCanCreate(false);
          setList(null);
          setError("Only super admins can access Users.");
          return;
        }
        if (!response.ok) throw new Error("Could not load users.");
        const result = await response.json();
        if (controller.signal.aborted) return;
        setList(result);
        setCanCreate(true);
      } catch {
        if (!controller.signal.aborted) {
          setList(null);
          setError("Could not load users. Please try again.");
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void load();
    return () => controller.abort();
  }, [filters]);

  function search(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setFilters({ q: String(form.get("q")).trim(), status: String(form.get("status")), page: 1 });
  }

  const pageCount = Math.max(1, Math.ceil((list?.total ?? 0) / pageSize));

  return (
    <section aria-labelledby="users-title" {...stylex.props(styles.page)}>
      <div {...stylex.props(styles.heading)}>
        <h1 id="users-title" {...stylex.props(styles.title)}>Users</h1>
        <button type="button" disabled={!canCreate} onClick={() => setShowCreate(true)} {...stylex.props(styles.button, styles.primary)}>
          Create user
        </button>
      </div>
      <div {...stylex.props(styles.panel)} aria-busy={loading}>
        <form onSubmit={search} {...stylex.props(styles.toolbar)}>
          <input type="search" name="q" maxLength={254} aria-label="Search users" placeholder="Search name or email" {...stylex.props(styles.field, styles.search)} />
          <select name="status" aria-label="User status" {...stylex.props(styles.field)}>
            <option value="">All statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
          <button type="submit" {...stylex.props(styles.button)}>Search</button>
        </form>
        <div {...stylex.props(styles.tableScroll)}>
          <table aria-label="Users" {...stylex.props(styles.table)}>
            <thead>
              <tr>
                {["Name", "Email", "Role", "Status", "Created"].map((column) => (
                  <th key={column} scope="col" {...stylex.props(styles.cell, styles.tableHead)}>{column}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading || error || !list?.users.length ? (
                <tr><td colSpan={5} {...stylex.props(styles.cell, styles.empty)}>
                  {error ? <span role="alert">{error}</span> : loading ? "Loading users…" : "No users found."}
                </td></tr>
              ) : list.users.map((user) => (
                <tr key={user.id}>
                  <th scope="row" {...stylex.props(styles.cell)}>{user.fullname}</th>
                  <td {...stylex.props(styles.cell)}>{user.email}</td>
                  <td {...stylex.props(styles.cell)}>{user.role}</td>
                  <td {...stylex.props(styles.cell)}>
                    <span {...stylex.props(styles.status, user.is_active ? styles.active : styles.inactive)}>
                      {user.is_active ? "Active" : "Inactive"}
                    </span>
                  </td>
                  <td {...stylex.props(styles.cell)}><time dateTime={user.created_at}>
                    {new Date(user.created_at).toLocaleDateString()}
                  </time></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <nav aria-label="User pagination" {...stylex.props(styles.pagination)}>
          <span>{list?.total ?? 0} users</span>
          <div {...stylex.props(styles.actions)}>
            <button type="button" disabled={loading || page <= 1} onClick={() => setFilters({ ...filters, page: page - 1 })} {...stylex.props(styles.button)}>Previous</button>
            <span>Page {page} of {pageCount}</span>
            <button type="button" disabled={loading || page >= pageCount} onClick={() => setFilters({ ...filters, page: page + 1 })} {...stylex.props(styles.button)}>Next</button>
          </div>
        </nav>
      </div>
      {showCreate && <CreateUserDialog
        onClose={() => setShowCreate(false)}
        onCreated={() => {
          setShowCreate(false);
          setFilters({ ...filters, page: 1 });
        }}
      />}
    </section>
  );
}
