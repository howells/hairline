// Real public observations from the chart-selection study: Met Office HadCET
// daily maxima, and ONS births joined to the GOV.UK bank holiday calendar.
import {
  births,
  summers,
} from "../../../research_notes/chart-selection/stories";

export const composeExamples = {
  "peak-and-run": {
    options: { format: "exact", unitNote: "Daily maximum, °C" },
    rows: summers.series
      .flat()
      .map((d) => ({ ...d, threshold: summers.threshold })),
  },
  "weekday-exceptions": {
    options: { format: "exact", unitNote: births.unit },
    rows: births.rows.map(({ date, event, value }) => ({
      date,
      event: event ? "Bank holiday" : null,
      value,
    })),
  },
};
