/** The development database of docker compose, unless DATABASE_URL names another. */
export function databaseUrl() {
  const password=encodeURIComponent(process.env.POSTGRES_PASSWORD??'local_dev_only');
  return process.env.DATABASE_URL??`postgresql://life:${password}@127.0.0.1:55432/project_life`;
}
