// Minimal typing for the `cloudflare:workers` module the Cloudflare adapter
// provides at runtime. Only the D1 surface /api/views uses; the full
// @cloudflare/workers-types package isn't worth a dependency for this.
declare module "cloudflare:workers" {
  interface D1PreparedStatement {
    bind(...values: unknown[]): D1PreparedStatement;
    run(): Promise<{ success: boolean }>;
    first<T = unknown>(...columnNames: string[]): Promise<T | null>;
  }

  interface D1Database {
    prepare(query: string): D1PreparedStatement;
  }

  export const env: {
    VIEWS_DB?: D1Database;
  };
}
