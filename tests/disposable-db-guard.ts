const allowedDatabases = new Set(["renovamed_test", "renovamed_ci"]);

export function assertDisposableTestDatabase(env: Partial<NodeJS.ProcessEnv>): void {
  if (env.APP_ENV !== "test" || env.AUTH_MODE !== "development") {
    throw new Error("Testes de integração exigem APP_ENV=test e AUTH_MODE=development");
  }
  const parse = (name: "DATABASE_URL" | "MIGRATE_DATABASE_URL", role: string) => {
    const raw = env[name];
    if (!raw) throw new Error(`${name} ausente para banco descartável`);
    const url = new URL(raw);
    const database = decodeURIComponent(url.pathname.slice(1));
    if (!['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) ||
        !allowedDatabases.has(database) || decodeURIComponent(url.username) !== role ||
        !['postgres:', 'postgresql:'].includes(url.protocol)) {
      throw new Error(`${name} não aponta para role/banco local descartável autorizado`);
    }
    return database;
  };
  if (parse("DATABASE_URL", "app_runtime") !== parse("MIGRATE_DATABASE_URL", "app_migrator")) {
    throw new Error("URLs de teste apontam para bancos diferentes");
  }
}
