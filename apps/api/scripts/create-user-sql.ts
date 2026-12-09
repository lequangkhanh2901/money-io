const [fullname, inputEmail] = Bun.argv.slice(2);
const email = inputEmail?.trim().toLowerCase();
if (
  !fullname?.trim() ||
  !email ||
  email.length > 254 ||
  !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
) {
  throw new Error("Provide the full name and email as arguments");
}

const password = (await Bun.stdin.text()).replace(/\r?\n$/, "");
if (password.length < 6 || new TextEncoder().encode(password).byteLength > 72) {
  throw new Error(
    "Provide a password of at least 6 characters and at most 72 UTF-8 bytes on stdin",
  );
}

const values = [
  Bun.randomUUIDv7(),
  fullname.trim(),
  email,
  await Bun.password.hash(password, { algorithm: "bcrypt", cost: 10 }),
];
const sqlValues = values
  .map((value) => "'" + value.replaceAll("'", "''") + "'")
  .join(", ");
console.log(
  "INSERT INTO users (id, fullname, email, password) VALUES (" +
    sqlValues +
    ");",
);
