// The marks an edition may name. Each composition accepts its own subset.
import { z } from "zod";

export const layersSchema = z.strictObject({
  context: z
    .enum(["square", "dot", "stem"])
    .optional()
    .describe(
      "Other observations. peak-and-run: square or dot. weekday-exceptions: stem or dot."
    ),
  primary: z
    .enum(["bar", "stem", "dot", "ring"])
    .optional()
    .describe(
      "The observations the story is about. peak-and-run: bar or stem. weekday-exceptions: dot or ring."
    ),
  reference: z
    .enum(["solid", "dotted"])
    .optional()
    .describe("The threshold line, or the lines at the closest edges."),
});

export type Layers = z.infer<typeof layersSchema>;
