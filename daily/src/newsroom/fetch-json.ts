import type { ZodType } from "zod";

const HEADERS = { "user-agent": "daily-chart/1.0" };
const TRIES = 4;

/** Fetches with a pause and another go when a source is busy. */
export const fetchText = async (url: string, accept = "*/*") => {
  for (let attempt = 1; ; attempt += 1) {
    // oxlint-disable-next-line no-await-in-loop -- each try waits for the last
    const response = await fetch(url, {
      headers: { ...HEADERS, accept },
      signal: AbortSignal.timeout(45_000),
    });

    if (response.ok) {
      // oxlint-disable-next-line no-await-in-loop -- the loop ends here
      return await response.text();
    }

    const busy = response.status === 429 || response.status >= 500;

    if (!busy || attempt === TRIES) {
      // oxlint-disable-next-line no-await-in-loop -- the loop ends here
      const body = await response.text();
      throw new Error(
        `${new URL(url).host} answered ${response.status}: ${body.slice(0, 300)}`
      );
    }

    // oxlint-disable-next-line no-await-in-loop -- the pause is the point
    await new Promise((resolve) => {
      setTimeout(resolve, attempt * 2000);
    });
  }
};

export const fetchJson = async <T>(url: string, schema: ZodType<T>) =>
  schema.parse(JSON.parse(await fetchText(url, "application/json")));
