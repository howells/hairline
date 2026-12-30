# Which chart earns its place?

**Start with the comparison.** Choose a chart that shows it, give a React author a plan when a standard form falls short, or decline when the evidence is missing.

Local research only. No new MCP tool, package export, selector UI, Daily behaviour or installed skill.

## What agents can actually draw

The [gallery](../../src/gallery/registry.ts) has 107 examples. Each [catalogue entry](charts.json) records the route, question, inputs, sign and zero handling, appearance, labels, phone constraints and source. `example` gives a sample shape and size. Only `maxRows` is a registry limit.

| Route | Gallery examples | What a caller has |
| --- | --: | --- |
| Registry | 13 | Ready-made charts, including repeated treatments of the same renderer |
| Registry wrapper | 1 | D7 uses the public slope chart inside a dashboard card |
| React | 70 | Component props. Some include functions, dates or app-specific formatting |
| Maps | 2 | Separate React map imports with geographic keys |
| Kit composition | 2 | Facets with a child drawing function |
| Internal | 19 | Dashboard presets. No public renderer for that exact treatment |

The [registry](../../src/schema/registry.ts), generated schemas, drawers and live MCP list agree on **seven kinds**. [Docs](../../site/src/agents.ts) and [examples](../../site/src/examples.ts) follow the registry. The main package exports 74 charts, with two more in maps. D8 plots 22 stations in two groups. The registered scatter takes 20 points. Never drop two stations to force a fit.

[Chartist](../../worker/src/mastra/agents/chartist.ts) accepts raw data and a point through `suggest-chart`. It chooses one kind and validates the payload. The other live tools are `list-charts`, `get-chart-tool` and `render-chart`. The gaps are source fidelity, alternatives and exclusions, a clean decline, and checks on the drawing.

## A first-party skill draft

> State the finding. Name the observations needed to prove it. Preserve the source, population, units, dates, denominators and gaps. If the comparison is missing, say what you need and stop.
>
> Try a registered type first. Validate against the schema, then compare every row with the source. If the story needs a custom arrangement, consult the kit and write a small React example. Never send JSX to the renderer.
>
> Put the finding and source outside the plot. Use ink for the focal comparison, one alert for a genuine exception, Hairline text roles, snapped rules and meaningful texture. Provide a name, description and table. Redraw at desktop and phone widths. Check the point survives without hover, colour or a caption. Reject hidden evidence, lost gaps and misleading rounding.

**“Which museum groups overtook Tate?”** Take the five most visited groups in the [2019 DCMS sample](../../src/charts/basics/dumbbell-queue.data.ts). Compare provisional annual visits in millions with 2025. The figures show order. They cannot explain closures or attendance changes.

```ts
import { drawers } from "@howells/hairline/draw";

import { select } from "./select";
import { stories } from "./stories";

const answer = select(stories["Which museum groups overtook Tate?"]);
if (answer.result === "chart") {
  const { kind, payload, why } = answer.primary;
  const drawing = drawers[kind](payload, {
    width: 342,
    title: why,
    animate: "off",
  });
}
```

Bind `question: "overtake"`, `subject: "Tate"`, two periods and five pairs. Tate went from 8.85m to 5.99m. The British Museum (6.24m to 6.44m) and Natural History (5.58m to 6.37m) both passed it. Slope shows the crossings. Asking how far each moved puts dumbbell first. Asking who overtook the British Museum returns `none`, even though other lines cross.

Load `@howells/hairline/hairline.css`, mount inside `.hl-root` and redraw at the measured width. For MCP send `kind` and `input: { payload, width }` to `render-chart` only for shareable data. View URLs encode the input.

## When a type falls short

The [kit catalogue](kit.json) groups all 89 runtime exports by role, input, meaning and constraints. These include constants and hooks. Supply scales for marks, axes and pointers. Give `Plot` a real table. Use `ChartSvg` for the accessible image and `Pointer` for keyboard and touch. [Selection](select.ts) returns parts, channels and row bindings for two authored examples.

- **Peak and duration.** [Met Office HadCET](https://www.metoffice.gov.uk/hadobs/hadcet/data/download.html) daily Central England maxima, June–August. 2022 peaked at 37.3 °C against 33.1 °C in 1976. At or above 25 °C, 1976 had 33 days and a 16-day run, against 18 and 8. [Aligned panels](summer.tsx) share scales and bracket each run. Missing days invalidate the comparison.
- **Exceptions within a weekly cycle.** Join [ONS births](https://www.ons.gov.uk/aboutus/transparencyandgovernance/freedomofinformationfoi/dailybirthsdata) to the [GOV.UK calendar](https://raw.githubusercontent.com/alphagov/calendars/master/lib/data/bank-holidays.json) by date. All 366 days in 2016 total 696,271 births in England and Wales. The busiest bank holiday had 1,713 births, 96 fewer than the quietest of the other 253 weekdays. [Weekday rows](births.tsx) keep all observations, shift colliding dots vertically and exclude weekends from the comparison.

Try `select(summers, "react")` or `select(births, "react")` with the [fixtures](stories.ts). Registry-only callers get `none`. Both drawings are specific to these data. Review each new assembly and its scales before use.

## What the probes found

- The seven [briefs](stories.ts) exercise every registered kind. The FAO apples sample excludes China. CDC intervals cover six selected areas. These examples test chart choice only.
- USNO daylight over 365 days fits the area. The daily line produces 47, 132 and 140 overlapping label pairs at 720, 342 and 312 px. July alone fits. The interval plot clips “District of Columbia” at 312.
- Two USGS earthquake years tie at 19. We suppress the default single highlight and name both in the accessible title. The stock description names only the first. At 312 px both year labels disappear from the axis. [Placement](placement.ts) rejects this and the layout failures above. The stock dumbbell has a table but no focusable SVG.
- Daily's [six choices](../../daily/src/newsroom/chart.ts) comprise five registered kinds plus TickRows. Only TickRows takes plain category/value rows. Its unit check admits 8,668, 8,654 and 21 at 500 per tick. The labels preserve the amounts, the marks show 17, 17 and 0.
- Four of six batches returned no usable lines in the earlier private replay. Offline checks distinguish empty or unparseable responses from an editorial decline. Keep interest and visible evidence at 0.50 each. Never fill a quiet day with a weak chart.

## Smallest release to consider

Give Chartist and Daily one React-free function. Expose it as a read-only `select-chart` tool. The agent interprets the brief and binds fields. Code verifies the rows, limits and comparison, then returns a choice and alternatives with reasons, a React plan or a decline. Check actual placement. Daily keeps its supported subset and separate editorial decision.

Reuse the [browse filters](catalog.ts) for question, shape, size and route. Separate ready-made charts and parts, grouped by role. Size filtering includes only known limits. Let Claude design the controls in Paper. Publish the short first-party skill via a generated well-known index as Stow does. Draw renderer details from the registry.

Compare both paths on the same unseen briefs in blind order. Test whether readers recover the point and numbers on a phone. Count wrong approvals, needless declines and upstream errors separately. Compare repetition within similar briefs. Try semantic retrieval only if phrasing repeatedly hides valid candidates and a held-out comparison shows a gain. The observed failures need no vector store.

## Reproduce locally

Use the workspace library build, the existing site build's Inter font and Playwright Chromium. The browser test blocks network access. The HTML and images go only to the supplied output directory.

```sh
pnpm exec vitest run tests/chart-selection.test.ts
out=$(mktemp -d /Volumes/Scratch/tmp/hairline/select.XXXXXXXX)
heavy node research_notes/chart-selection/check.ts "$out"
```

The [tests](../../tests/chart-selection.test.ts) check catalogue coverage, source rows, tables, derived claims and declines. The [browser check](check.ts) measures layout, verifies positions for 184 temperatures and 366 births, checks keyboard output and runs axe at phone width. Actual screen-reader use and the remaining gallery drawings are untested.
