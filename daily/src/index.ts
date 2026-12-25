import { app } from "./app";
import { runMorning } from "./morning";

export default {
  fetch: app.fetch,
  async scheduled(_controller, env) {
    await runMorning(env);
  },
} satisfies ExportedHandler<Env>;
