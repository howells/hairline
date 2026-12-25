// The bindings wrangler.jsonc gives the Worker, and its secrets.
interface Env {
  AI: Ai;
  /** Where the morning's draft goes for approval. Secret. */
  APPROVER_EMAIL: string;
  BROWSER: BrowserRun;
  DB: D1Database;
  /** The site's public origin, for every link in a page or an email. */
  PUBLIC_URL: string;
  /** Secret. */
  RESEND_API_KEY: string;
  RESEND_FROM: string;
  RESEND_SEGMENT_ID: string;
  RESEND_TOPIC_ID: string;
  /** An empty database the desk's own SQL runs in, away from the editions. */
  SCRATCH: D1Database;
  /** Signs confirmation and approval links. Secret. */
  SIGNING_KEY: string;
}

declare module "*.css" {
  const text: string;
  export default text;
}
