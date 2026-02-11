import "dotenv/config";
import { hash } from "@node-rs/argon2";
import pg from "pg";

const { Client } = pg;

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error("DATABASE_URL is not set");
}

const email = (process.env.ADMIN_EMAIL ?? "admin@shturman.local").trim().toLowerCase();
const password = process.env.ADMIN_PASSWORD ?? "ChangeMe123!";
const fullName = process.env.ADMIN_NAME ?? "System Administrator";

const client = new Client({ connectionString: databaseUrl });

await client.connect();

try {
  const passwordHash = await hash(password, {
    memoryCost: 19_456,
    timeCost: 2,
    parallelism: 1,
  });

  const userResult = await client.query(
    `
      insert into users (id, email, full_name, password_hash, is_active, created_at, updated_at, two_factor_enabled)
      values (gen_random_uuid(), $1, $2, $3, true, now(), now(), false)
      on conflict ((lower(email)))
      do update set full_name = excluded.full_name, password_hash = excluded.password_hash, updated_at = now()
      returning id
    `,
    [email, fullName, passwordHash]
  );

  const userId = userResult.rows[0]?.id;

  if (!userId) {
    throw new Error("Cannot resolve admin user id");
  }

  await client.query(
    `
      insert into user_roles (id, user_id, role, created_at)
      values (gen_random_uuid(), $1, 'admin', now())
      on conflict (user_id, role) do nothing
    `,
    [userId]
  );

  console.log(`Admin user ready: ${email}`);
} finally {
  await client.end();
}
