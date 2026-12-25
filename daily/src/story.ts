// What an edition is made of: the words, the chart, and where it came from.
import { z } from "zod";

import { editionChartSchema } from "./newsroom/chart";

export const storySchema = z.object({
  chart: editionChartSchema,
  headline: z.string(),
  /** The SELECT the chart was drawn from. */
  query: z.string(),
  source: z.object({ note: z.string(), title: z.string(), url: z.url() }),
  standfirst: z.string(),
  /** Why it is today's: shown when it is sent for approval. */
  whyToday: z.string(),
});

export type Story = z.infer<typeof storySchema>;
