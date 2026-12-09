import type { UserCredentials } from "../../user";

interface LoginDependencies {
  findUser(email: string): Promise<UserCredentials | null>;
  verifyPassword(password: string, hash?: string): Promise<boolean>;
}

export async function login(
  email: string,
  password: string,
  deps: LoginDependencies,
) {
  const user = await deps.findUser(email);
  const valid = await deps.verifyPassword(password, user?.password);
  if (!user?.is_active || !valid) return null;

  return {
    id: user.id,
    fullname: user.fullname,
    email: user.email,
    role: user.role,
  };
}
