// Bindings and secrets available on the Worker.
// Regenerate with `npm run cf-typegen` after you change wrangler.jsonc.
interface CloudflareEnv {
  DB: D1Database;
  ASSETS: Fetcher;
  GROQ_API_KEY: string;
  BETA_UNLOCK: string;
  FREE_ROUNDS_PER_DAY: string;
}
