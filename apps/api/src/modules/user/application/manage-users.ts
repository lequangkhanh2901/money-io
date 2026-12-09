import { uuidV7 } from "../../../shared/uuid-v7";
import { hash } from "bcryptjs";
import {
  insertUser,
  patchUser,
  type UserDatabase,
  type UserFields,
} from "../infrastructure/users";

export class InvalidUserInput extends Error {}

type UserInput = {
  fullname: string;
  email: string;
  password: string;
  isActive?: boolean;
  role?: string;
};

function normalizeEmail(value: string) {
  const email = value.trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new InvalidUserInput("Invalid email");
  }
  return email;
}

function requiredText(value: string, field: string) {
  const trimmed = value.trim();
  if (!trimmed) throw new InvalidUserInput(`${field} is required`);
  return trimmed;
}

function hashPassword(password: string) {
  if (
    password.length < 6 ||
    new TextEncoder().encode(password).byteLength > 72
  ) {
    throw new InvalidUserInput(
      "Password must have at least 6 characters and at most 72 UTF-8 bytes",
    );
  }
  return hash(password, 10);
}

export async function createUser(db: UserDatabase, input: UserInput) {
  const fullname = requiredText(input.fullname, "Full name");
  const email = normalizeEmail(input.email);
  const role = requiredText(input.role ?? "user", "Role");
  const password = await hashPassword(input.password);
  const user = await insertUser(db, uuidV7(), {
    fullname,
    email,
    password,
    role,
    is_active: input.isActive === false ? 0 : 1,
  });
  if (!user) throw new Error("User insert returned no row");
  return user;
}

export async function updateUser(
  db: UserDatabase,
  id: string,
  input: Partial<UserInput>,
) {
  const fields: Partial<UserFields> = {};
  if (input.fullname !== undefined)
    fields.fullname = requiredText(input.fullname, "Full name");
  if (input.email !== undefined) fields.email = normalizeEmail(input.email);
  if (input.role !== undefined) fields.role = requiredText(input.role, "Role");
  if (input.isActive !== undefined) fields.is_active = input.isActive ? 1 : 0;
  if (input.password !== undefined)
    fields.password = await hashPassword(input.password);
  return patchUser(db, id, fields);
}
