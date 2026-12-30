---
name: hairline
description: Choose, draw and verify a Hairline chart from a story and real observations. Use for editorial graphics, React charts, custom compositions with the Hairline kit and decisions to decline a weak or unsupported claim.
---

# Hairline

Start with one sentence the reader should be able to verify in the picture. Name the observations that would make that sentence false. Keep the source, dates, population, units, denominators, missing values and any transformations with the data.

If the source cannot settle the question, explain what is missing. If a sentence communicates everything a chart would add, use the sentence. A deadline or a desire for variety is no reason to draw.

## Browse the whole library

Use the [Hairline MCP server](https://hairline-mcp.daniel-0c0.workers.dev/api/mcp/hairline/mcp) only with shareable data. Render links contain the input. For private data, work locally with the package and its schemas.

1. Start with `list-charts`. Filter by the evidence you have. Try `{"shape":"regions","rows":3}` for a map, `{"shape":"ohlc"}` for open, high, low and close, or `{"shape":"network"}` for nodes and links. Add a `job` such as `distribution` to narrow it. An empty list means no match for those filters.
2. Pass one returned `kind` to `get-chart-tool`. Read `description`, `limits`, `variants` and `inputSchema`. Each variant has a gallery ID, a question and phone advice. Gallery IDs are for browsing. Use the kind for drawing.
3. The returned `example` is a complete `render-chart` call. Copy the structure, replace the example values and labels with the source observations, then render. Keep numbers numeric. Omit height unless the layout needs it. Use the field paths in `invalid_fields` to correct mistakes.

## Shortcut for a common comparison

1. Map the columns in the source to the [brief schema](https://hairline.danielhowells.com/.well-known/agent-skills/hairline/references/brief.json). Keep numbers numeric. Check the period order and units. Never infer a missing zero, denominator or interval.
2. Call `select-chart` with `{brief}`. It uses no model. Read the object described by the tool's output schema. Its `result` field is `chart`, `none` or `compose`. With permission to use Workers AI, `suggest-chart` can map a plain-English `point`, `unit` and an array of source `rows` with the original column headings. Check the mapping against the question.
3. A `chart` result contains a validated primary choice and any valid alternatives, each with a reason and a limitation. Choose by what needs to be seen. Prefer a different recent treatment only when it makes the comparison equally clear.
4. A `none` result gives a reason. Fix missing evidence at the source or stop. If the evidence is sound and the registry lacks the form, a React author can consult the kit below.

| Question | Evidence to bring |
| --- | --- |
| `compare` | Two or more named quantities in a common unit. Set `perMark`. Decline if a positive value vanishes or two values merge. |
| `change` | Matched before and after observations, with the two periods named. Compare the size of each gap. |
| `overtake` | The same pairs with a strict reversal. The subject is the one passed. A tie proves no overtake. |
| `trajectory` | One daily series. Preserve gaps as explicit nulls. Signed readings are fine. |
| `volume` | Nonnegative daily amounts with a meaningful zero. |
| `relationship` | At least three distinct points. Label both measures and units. Avoid causal language. |
| `uncertainty` | Estimates, interval endpoints and their published coverage fraction. |

## Worked example with a brief

“Which museum groups overtook Tate?” Use the five busiest groups in 2019 in [DCMS Table 1a](https://www.gov.uk/government/statistical-data-sets/museums-and-galleries-monthly-visits), June 2026 release. Sum the monthly visits for each calendar year and express them in millions to two decimal places. These figures are provisional. Send this to `select-chart`.

```json
{
  "brief": {
    "question": "overtake",
    "subject": "Tate",
    "periods": ["2019", "2025"],
    "unit": "Visits in millions",
    "rows": [
      { "label": "Tate", "before": 8.85, "after": 5.99 },
      { "label": "British Museum", "before": 6.24, "after": 6.44 },
      { "label": "National Gallery", "before": 6.01, "after": 4.15 },
      { "label": "Natural History", "before": 5.58, "after": 6.37 },
      { "label": "Science Museum", "before": 5.19, "after": 4.16 }
    ]
  }
}
```

Use `slope`. In 2019 both the British Museum and Natural History were below Tate. In 2025 both were above it. Keep Tate in ink and label both ends. The endpoint data cannot tell us when the groups crossed or why visits changed. For “How far did each group move?” choose `change` and use `dumbbell-queue`. For “Who overtook the British Museum?” return no chart.

## Worked example with a map

“Where along the mainland US Pacific coast were Christmas trees cut in 2022?” Use the three coastal states from [USDA Census of Agriculture, table 35](https://www.nass.usda.gov/Publications/AgCensus/2022/Full_Report/Volume_1,_Chapter_2_US_State_Level/st99_2_035_035.pdf). The unit is cultivated trees cut, not farms or acres. Call `list-charts` with `{"shape":"regions","job":"spatial","rows":3}`, then `get-chart-tool` with `{"kind":"us-choropleth"}`. Send this to `render-chart`.

```json
{
  "kind": "us-choropleth",
  "input": {
    "payload": {
      "title": "Cultivated Christmas trees cut on the US Pacific coast, 2022",
      "data": [
        { "state": "WA", "value": 936904 },
        { "state": "OR", "value": 4823877 },
        { "state": "CA", "value": 130730 }
      ],
      "unit": "Trees",
      "thresholds": [100000, 500000, 1000000, 4000000],
      "highlight": "OR",
      "emptyLabel": "Outside scope",
      "table": true
    },
    "width": 720
  }
}
```

Repeat with `width` 342. Oregon accounts for 4,823,877 of the three states’ 5,891,511 trees. The other states must stay unmeasured. For a question about precise differences, use a common scale such as `h-bars`. For trees per acre, decline until the source supplies compatible acreage.

## Draw or compose

- For a `chart` decision, take `kind` and `payload` directly from `primary` or a chosen alternative. Call `render-chart` with `{kind, input: {payload, width}}`. Share the returned `url` when present. Large inputs may have no link. Request `format: "document"` only for standalone HTML.
- Use `format: "react"` to request integration code. Check the installed version’s `@howells/hairline/json-schema/index.json` for the kind before importing it. The hosted renderer may be ahead of npm.
- For React, load `@howells/hairline/hairline.css` once, mount inside `.hl-root` and call `drawers[kind](payload, {width, animate: "off"})` from `@howells/hairline/draw`. Recompute width on resize. Keep the finding and source in the surrounding figure.
- The [gallery catalogue](https://hairline.danielhowells.com/.well-known/agent-skills/hairline/references/charts.json) lists questions, visual character, inputs, limits, phone risks and delivery routes. Every entry has a renderable `kind`. The `route` describes how the gallery builds the example. Use the schema for its exact JSON fields.
- For a bespoke drawing call `list-charts` with `{"kitRole":"mark"}` or another role alone. Check inputs, scales and constraints in the [kit catalogue](https://hairline.danielhowells.com/.well-known/agent-skills/hairline/references/kit.json) and import available parts from `@howells/hairline/kit`. Use `target: "react"` for a plan comparing a peak with the longest threshold run (`peak-and-run`) or events with weekday peers (`weekday-exceptions`). A `compose` result describes bindings, scales and parts. Author and test the React drawing locally. Never submit a plan or JSX to the renderer.
- For example, to compare a hotter peak with a longer hot spell, align two complete seasons in panels with the same day and temperature scales. Use `Bar` from the threshold and `HRule` with `Tick` for the longest run. Share the day coordinate with `Pointer`. Verify the longest consecutive run independently, including the final day.

## Inspect the result

Use one ink focus. Keep context quiet, rules snapped, and hatching meaningful. Reserve an alert for a real exception. Use Hairline's text roles. Keep essential evidence visible without hover or colour.

Draw at desktop and phone widths, for example 720 and 342 CSS pixels, plus the narrowest actual container. Inspect the rendered pixels. Verify labels, signs, decimals, units and endpoints against the source. Check ties, empty days, collisions, cropped text and misleading tick counts. For the museum example, distinguish 4.15 from 4.16 and verify all ten endpoints.

Check the accessible name, description and data table. For custom work give `Plot` the table and `ChartSvg` the description. Check keyboard focus, touch and reduced motion for interactive drawings. If a necessary distinction disappears, change the treatment, show a table or decline. Report the finding, source, limitation and sizes actually checked.
