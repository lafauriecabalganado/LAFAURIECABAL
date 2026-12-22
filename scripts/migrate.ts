/** Aplica las migraciones SQL de ./drizzle (PGlite o PostgreSQL según DATABASE_URL). */
import { createDb, isPostgresUrl } from "../src/db/client";

async function main() {
  const db = createDb();
  if (isPostgresUrl()) {
    const { migrate } = await import("drizzle-orm/postgres-js/migrator");
    await migrate(db as never, { migrationsFolder: "./drizzle" });
  } else {
    const { migrate } = await import("drizzle-orm/pglite/migrator");
    await migrate(db, { migrationsFolder: "./drizzle" });
  }
  console.log("✓ Migraciones aplicadas");
  process.exit(0);
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
