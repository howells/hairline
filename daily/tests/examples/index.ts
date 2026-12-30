import { sheetSchema } from "../../../src/edition/payload";
import { composeChart } from "../../src/newsroom/chart";
import { storySchema } from "../../src/story";
import { boardExamples } from "./board";
import { composeExamples } from "./compose";
import { formExamples } from "./forms";
import { glanceExamples } from "./glance";
import { lupiExamples } from "./lupi";
import { originalExamples } from "./originals";
import { registeredExamples } from "./registered";

export const examples = Object.entries({
  ...boardExamples,
  ...composeExamples,
  ...formExamples,
  ...glanceExamples,
  ...lupiExamples,
  ...originalExamples,
  ...registeredExamples,
}).map(([id, { options, rows }]) => ({ id, options, rows }));

export const edition = ({ id, options, rows }: (typeof examples)[number]) => {
  const sheet = sheetSchema.parse({ observations: rows, options });
  const result = composeChart(id, sheet.observations, sheet.options);

  if (!result.ok) {
    throw new Error(`${id} ${result.problems.join(" ")}`);
  }

  const story = {
    chart: result.chart,
    headline: id,
    query: "SELECT * FROM observations",
    source: {
      note: "Proof",
      title: "Observations",
      url: "https://example.org/",
    },
    standfirst: "",
    whyToday: "",
  };

  const saved = JSON.stringify(story);

  return storySchema.parse(JSON.parse(saved));
};
