import { spawnSync } from "node:child_process";
import path from "node:path";

const DIRECT_DB_ENV_KEYS = [
  "DIRECT_URL",
  "DATABASE_URL_UNPOOLED",
  "POSTGRES_URL_NON_POOLING",
  "DATABASE_URL",
];

function resolveBin(name) {
  const filename = process.platform === "win32" ? `${name}.cmd` : name;
  return path.join(process.cwd(), "node_modules", ".bin", filename);
}

function runStep(binary, args, env = process.env) {
  const result = spawnSync(resolveBin(binary), args, {
    stdio: "inherit",
    env,
    shell: process.platform === "win32",
  });

  if (result.error) {
    process.stderr.write(`Build step failed to start (${binary}): ${result.error.message}\n`);
    process.exit(1);
  }

  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}

function resolveMigrationDatabaseUrl(env) {
  for (const key of DIRECT_DB_ENV_KEYS) {
    const value = env[key]?.trim();
    if (value) return value;
  }
  return null;
}

function shouldRunVercelMigrations(env) {
  return env.VERCEL === "1";
}

function main() {
  runStep("prisma", ["generate"]);

  if (shouldRunVercelMigrations(process.env)) {
    const migrationDatabaseUrl = resolveMigrationDatabaseUrl(process.env);
    if (!migrationDatabaseUrl) {
      process.stderr.write(
        "Skipping Prisma migrations on Vercel build: no database URL environment variable is set.\n",
      );
    } else {
      runStep("prisma", ["migrate", "deploy"], {
        ...process.env,
        DATABASE_URL: migrationDatabaseUrl,
      });
    }
  }

  runStep("next", ["build"]);
}

main();
