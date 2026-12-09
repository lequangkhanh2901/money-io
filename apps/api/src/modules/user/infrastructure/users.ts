export interface UserCredentials {
  id: string;
  fullname: string;
  email: string;
  password: string;
  is_active: 0 | 1;
  role: string;
}

export interface UserDatabase {
  prepare(sql: string): {
    bind(...values: (string | number)[]): {
      first<T>(): Promise<T | null>;
      all<T>(): Promise<{ results: T[] }>; 
    };
  };
}

export type User = Omit<UserCredentials, "password"> & {
  created_at: string;
  updated_at: string;
};

export type UserFields = Pick<
  UserCredentials,
  "fullname" | "email" | "password" | "is_active" | "role"
>;

const publicColumns =
  "id, fullname, email, is_active, role, created_at, updated_at";

export function findUserByEmail(db: UserDatabase, email: string) {
  return db
    .prepare(
      "SELECT id, fullname, email, password, is_active, role FROM users WHERE email = ?",
    )
    .bind(email)
    .first<UserCredentials>();
}

export function findUserById(db: UserDatabase, id: string) {
  return db
    .prepare(`SELECT ${publicColumns} FROM users WHERE id = ?`)
    .bind(id)
    .first<User>();
}

export function insertUser(db: UserDatabase, id: string, fields: UserFields) {
  return db
    .prepare(
      `INSERT INTO users (id, fullname, email, password, is_active, role)
     VALUES (?, ?, ?, ?, ?, ?) RETURNING ${publicColumns}`,
    )
    .bind(
      id,
      fields.fullname,
      fields.email,
      fields.password,
      fields.is_active,
      fields.role,
    )
    .first<User>();
}

export function patchUser(
  db: UserDatabase,
  id: string,
  fields: Partial<UserFields>,
) {
  const assignments: string[] = [];
  const values: (string | number)[] = [];
  for (const column of [
    "fullname",
    "email",
    "password",
    "is_active",
    "role",
  ] as const) {
    const value = fields[column];
    if (value === undefined) continue;
    assignments.push(`${column} = ?`);
    values.push(value);
  }
  if (!assignments.length) {
    return db
      .prepare(`SELECT ${publicColumns} FROM users WHERE id = ?`)
      .bind(id)
      .first<User>();
  }
  return db
    .prepare(
      `UPDATE users SET ${assignments.join(", ")},
     updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
     WHERE id = ? RETURNING ${publicColumns}`,
    )
    .bind(...values, id)
    .first<User>();
}

export async function listUsers(
  db: UserDatabase,
  { q, isActive, page, limit }: { q: string; isActive?: 0 | 1; page: number; limit: number },
) {
  const where = `WHERE (instr(lower(fullname), lower(?)) > 0 OR instr(lower(email), lower(?)) > 0)
    ${isActive === undefined ? "" : "AND is_active = ?"}`;
  const filters = isActive === undefined ? [q, q] : [q, q, isActive];
  const [rows, count] = await Promise.all([
    db.prepare(`SELECT ${publicColumns} FROM users ${where}
      ORDER BY created_at DESC, id DESC LIMIT ? OFFSET ?`)
      .bind(...filters, limit, (page - 1) * limit).all<User>(),
    db.prepare(`SELECT COUNT(*) AS total FROM users ${where}`)
      .bind(...filters).first<{ total: number }>(),
  ]);
  return { users: rows.results, total: count?.total ?? 0, page, limit };
}
