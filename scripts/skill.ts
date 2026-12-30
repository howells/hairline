// Blume publishes the skill and digest under /docs. Discover the same skill
// at the site root and attach the contracts built from this checkout.
import {
  copyFileSync,
  cpSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";

import { chartBriefSchema } from "@howells/hairline/schema";
import { z } from "zod";

const root = new URL("../", import.meta.url);
const dist = new URL("dist/.well-known/", root);
const published = new URL("dist/docs/.well-known/agent-skills/", root);

const manifest = z.object({
  skills: z.tuple([
    z.object({
      description: z.string(),
      name: z.literal("hairline"),
      type: z.literal("skill-md"),
    }),
  ]),
});

const {
  skills: [{ name, description }],
} = manifest.parse(
  JSON.parse(readFileSync(new URL("index.json", published), "utf-8"))
);

cpSync(published, new URL("agent-skills/", dist), { recursive: true });

const dir = new URL(`agent-skills/${name}/`, dist);
const references = new URL("references/", dir);

mkdirSync(references, { recursive: true });

for (const file of ["charts.json", "kit.json"]) {
  copyFileSync(new URL(`src/gallery/${file}`, root), new URL(file, references));
}

const schema = z.toJSONSchema(chartBriefSchema, { io: "input" });

writeFileSync(
  new URL("brief.json", references),
  `${JSON.stringify(schema, null, 2)}\n`
);

cpSync(dir, new URL(`skills/${name}/`, dist), { recursive: true });

const files = [
  "SKILL.md",
  "references/brief.json",
  "references/charts.json",
  "references/kit.json",
];

const index = { skills: [{ description, files, name }] };

writeFileSync(
  new URL("skills/index.json", dist),
  `${JSON.stringify(index, null, 2)}\n`
);
