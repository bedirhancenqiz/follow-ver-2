/**
 * Uretimde uygulama follow_app gibi kisitli bir rolle baglanir.
 * Migration sahibi (POSTGRES_USER) bu betikle rolu olusturur ve yalnizca DML verir.
 */
import pg from "pg";

const ownerUrl = process.env.MIGRATE_DATABASE_URL;
const appUser = process.env.APP_DB_USER ?? "follow_app";
const appPass = process.env.APP_DB_PASSWORD;

if (!ownerUrl || !appPass) {
  process.exit(0);
}
if (!/^[a-z_][a-z0-9_]*$/.test(appUser)) {
  throw new Error("APP_DB_USER yalnızca küçük harf, rakam ve alt çizgi içerebilir.");
}

const client = new pg.Client({ connectionString: ownerUrl });
await client.connect();
try {
  const db = (await client.query("select current_database() as name")).rows[0].name;
  if (!/^[a-z_][a-z0-9_]*$/.test(db)) throw new Error("Veritabanı adı beklenen kalıba uymuyor.");

  const exists = await client.query("select 1 from pg_roles where rolname = $1", [appUser]);
  const password = appPass.replace(/'/g, "''");
  if (exists.rowCount === 0) {
    await client.query(
      `CREATE ROLE ${appUser} LOGIN PASSWORD '${password}' NOSUPERUSER NOCREATEDB NOCREATEROLE`,
    );
  } else {
    await client.query(
      `ALTER ROLE ${appUser} LOGIN PASSWORD '${password}' NOSUPERUSER NOCREATEDB NOCREATEROLE`,
    );
  }

  await client.query(`GRANT CONNECT ON DATABASE ${db} TO ${appUser}`);
  await client.query(`GRANT USAGE ON SCHEMA public TO ${appUser}`);
  await client.query(`REVOKE CREATE ON SCHEMA public FROM ${appUser}`);
  await client.query(
    `GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO ${appUser}`,
  );
  await client.query(`GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO ${appUser}`);
  await client.query(
    `ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO ${appUser}`,
  );
  await client.query(
    `ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO ${appUser}`,
  );
} finally {
  await client.end();
}
