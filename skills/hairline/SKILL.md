---
name: hairline
description: Choose, draw and verify a Hairline chart from a story and real observations. Use for editorial graphics, React charts, custom compositions with the Hairline kit and decisions to decline a weak or unsupported claim.
---

# Hairline

Start with one sentence the reader should be able to verify in the picture. Name the observations that would make that sentence false. Keep the source, dates, population, units, denominators, missing values and any transformations with the data.

If the source cannot settle the question, explain what is missing. If a sentence communicates everything a chart would add, use the sentence. A deadline or a desire for variety is no reason to draw.

## Choose the comparison

Use the [Hairline MCP server](https://hairline-mcp.daniel-0c0.workers.dev/api/mcp/hairline/mcp) only with shareable data. Render links contain the input. For private data, work locally with the package and its schemas.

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

## Worked example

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

## Draw or compose

- For a `chart` decision, take `kind` and `payload` directly from `primary` or a chosen alternative. Call `render-chart` with `{kind, input: {payload, width}}`. Share the returned `url`. Request `format: "document"` only for standalone HTML.
- If you already know the chart you want, use `list-charts` for the supported kinds and `get-chart-tool` for one kind's input schema. If a render fails, correct the fields named in `invalid_fields` before retrying.
- For React, load `@howells/hairline/hairline.css` once, mount inside `.hl-root` and call `drawers[kind](payload, {width, animate: "off"})` from `@howells/hairline/draw`. Recompute width on resize. Keep the finding and source in the surrounding figure.
- The [gallery catalogue](https://hairline.danielhowells.com/.well-known/agent-skills/hairline/references/charts.json) lists questions, visual character, inputs, limits, phone risks and delivery routes. Only `registry` denotes a ready-made payload. React components, maps, wrappers, kit compositions and internal examples have other contracts.
- For a bespoke drawing consult the [kit catalogue](https://hairline.danielhowells.com/.well-known/agent-skills/hairline/references/kit.json) and import available parts from `@howells/hairline/kit`. Use `target: "react"` for a plan comparing a peak with the longest threshold run (`peak-and-run`) or events with weekday peers (`weekday-exceptions`). A `compose` result describes bindings, scales and parts. Author and test the React drawing locally. Never submit a plan or JSX to the renderer.
- For example, to compare a hotter peak with a longer hot spell, align two complete seasons in panels with the same day and temperature scales. Use `Bar` from the threshold and `HRule` with `Tick` for the longest run. Share the day coordinate with `Pointer`. Verify the longest consecutive run independently, including the final day.

## Inspect the result

Use one ink focus. Keep context quiet, rules snapped, and hatching meaningful. Reserve an alert for a real exception. Use Hairline's text roles. Keep essential evidence visible without hover or colour.

Draw at desktop and phone widths, for example 720 and 342 CSS pixels, plus the narrowest actual container. Inspect the rendered pixels. Verify labels, signs, decimals, units and endpoints against the source. Check ties, empty days, collisions, cropped text and misleading tick counts. For the museum example, distinguish 4.15 from 4.16 and verify all ten endpoints.

Check the accessible name, description and data table. For custom work give `Plot` the table and `ChartSvg` the description. Check keyboard focus, touch and reduced motion for interactive drawings. If a necessary distinction disappears, change the treatment, show a table or decline. Report the finding, source, limitation and sizes actually checked.
