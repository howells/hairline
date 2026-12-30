import { describe, expect, it } from "vitest";

import {
  describeColumns,
  fromColumns,
  mappingSchema,
  suggestionInput,
} from "../src/mastra/agents/brief";

const request = {
  point: "Which museum groups overtook Tate?",
  rows: [
    { "2019": 8.85, "2025": 5.99, group: "Tate" },
    { "2019": 6.24, "2025": 6.44, group: "British Museum" },
    { "2019": 5.58, "2025": 6.37, group: "Natural History" },
  ],
  unit: "Visits in millions",
};

const fields = { after: "2025", before: "2019", label: "group" };
const answer = { fields, question: "overtake", subject: "Tate" } as const;

describe("Chartist column binding", () => {
  it("shows the model shared headings and types without the observations", () => {
    const source = {
      ...request,
      rows: [
        { "2019": null, "2025": 5.99, extra: 8.85, group: "Tate" },
        request.rows[1],
      ],
    };

    expect(describeColumns(source)).toStrictEqual({
      columns: [
        { name: "2019", types: ["null", "number"] },
        { name: "2025", types: ["number"] },
        { name: "group", types: ["string"] },
      ],
      point: request.point,
      unit: request.unit,
    });
  });

  it("requires the subject of a crossing even if other ranks reversed", () => {
    expect(
      mappingSchema.safeParse({ fields, question: "overtake" }).success
    ).toBe(false);
    expect(
      mappingSchema.safeParse({ fields, question: "change" }).success
    ).toBe(true);
  });

  it("retains every original observation in order in both candidates", () => {
    const choice = fromColumns(
      suggestionInput.parse(request),
      mappingSchema.parse(answer)
    );

    expect(choice).toMatchObject({
      alternatives: [
        {
          kind: "dumbbell-queue",
          payload: {
            data: request.rows.map((row) => ({
              after: row["2025"],
              before: row["2019"],
              label: row.group,
            })),
          },
        },
      ],
      primary: {
        kind: "slope",
        payload: {
          labels: ["2019", "2025"],
          rows: request.rows.map((row) => ({
            from: row["2019"],
            name: row.group,
            to: row["2025"],
          })),
        },
      },
      result: "chart",
    });
  });

  it("refuses invented data, repeated columns and missing source values", () => {
    expect(
      mappingSchema.safeParse({ ...answer, rows: request.rows }).success
    ).toBe(false);
    expect(
      fromColumns(request, { ...answer, fields: { ...fields, after: "2019" } })
        .result
    ).toBe("none");
    expect(
      fromColumns(request, { ...answer, fields: { ...fields, before: "2018" } })
        .result
    ).toBe("none");
    expect(
      fromColumns(
        { ...request, rows: [...request.rows, { group: "Missing" }] },
        answer
      ).result
    ).toBe("none");
    expect(
      fromColumns(request, { ...answer, subject: "British Museum" }).result
    ).toBe("none");
  });

  it("keeps a decline separate from missing model output", () => {
    expect(fromColumns(request, { question: "none" })).toMatchObject({
      reason: expect.stringContaining("could not match"),
      result: "none",
    });
    expect(
      mappingSchema.safeParse({ question: "none", reason: "No cost data" })
        .success
    ).toBe(false);
    expect(mappingSchema.safeParse({}).success).toBe(false);
    expect(
      suggestionInput.safeParse({
        ...request,
        rows: [{ note: "a".repeat(20_000) }],
      }).success
    ).toBe(false);
  });
});
