import { compare } from "bcryptjs";

const bcryptPattern = /^\$2b\$10\$[./A-Za-z0-9]{53}$/;
const dummyHash =
  "$2b$10$hTyX.8y9yJek9XXCz1y4/efmd.WYSb7RaEUtbqRCcXGsOY2qc2fuC";

export async function verifyPassword(password: string, storedHash?: string) {
  // bcrypt only considers the first 72 bytes. Reject longer inputs before comparing.
  if (new TextEncoder().encode(password).byteLength > 72) return false;

  const hash = storedHash && bcryptPattern.test(storedHash) ? storedHash : null;
  const valid = await compare(password, hash ?? dummyHash);
  return hash !== null && valid;
}
