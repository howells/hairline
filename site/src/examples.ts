import type { ChartEntry } from "@howells/hairline/schema";
import { z } from "zod";

import { exampleFor } from "../../examples";
import type { Payload } from "../../examples";

const Rows = z.array(z.record(z.string(), z.json())).min(1);

/** One object on one line: { label: "K2", value: 8611 }. */
const row = (item: Payload) =>
  `{ ${Object.entries(item)
    .map(([key, value]) => `${key}: ${JSON.stringify(value)}`)
    .join(", ")} }`;

/** A prop's value as it reads in JSX: arrays of objects one row to a line. */
const literal = (value: Payload[string]) => {
  const rows = Rows.safeParse(value);

  return rows.success
    ? `[\n${rows.data.map((item) => `    ${row(item)},`).join("\n")}\n  ]`
    : JSON.stringify(value);
};

/** The copyable code for a chart: its import and a call with the example payload. */
export const exampleCode = ({ component, kind, standalone }: ChartEntry) => {
  if (standalone !== true) {
    return [
      'import { drawers } from "@howells/hairline/draw";',
      'import "@howells/hairline/hairline.css";',
      "",
      `const payload = ${JSON.stringify(exampleFor(kind), null, 2)};`,
      "",
      "export function Chart() {",
      `  return <div className="hl-root">{drawers["${kind}"](payload)}</div>;`,
      "}",
    ].join("\n");
  }

  const props = Object.entries(exampleFor(kind)).map(([name, value]) =>
    z.string().safeParse(value).success
      ? `  ${name}=${JSON.stringify(value)}`
      : `  ${name}={${literal(value)}}`
  );

  return [
    `import { ${component} } from "@howells/hairline/${kind}";`,
    "",
    `<${component}`,
    ...props,
    "/>;",
  ].join("\n");
};
