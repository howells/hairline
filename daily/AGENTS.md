# Hairline Daily

A Cloudflare Worker that publishes one odd chart a day at `hairline.danielhowells.com/daily` and emails it to readers through Resend. Vercel passes `/daily` to it (`vercel.json` at the root).

## A day

1. A timer (`wrangler.jsonc`) runs every 15 minutes from 06:00 to 10:45 UTC. `src/morning.ts` claims the day if it has no edition yet, up to three tries.
2. `src/newsroom/pitches.ts` pitches twenty headlines, and `interest.ts` has a decision model (Clef 2) score each for interest. `desk.ts` takes the best eight to free public data (`sources.ts`, `wikipedia-table.ts`) and files one. The finished headline is scored too: under `BAR` it is kept, and the desk goes on looking while it has tokens to spare. The model writes the words and a SELECT; D1 runs the SELECT and its rows are the chart. `chart.ts` checks the chart fits a phone and `figures.ts` checks every number in the words against the data.
3. The chart is drawn as a PNG by Browser Run and emailed to `APPROVER_EMAIL` with a signed link.
4. On the review page: Send it drafts a Resend broadcast, sends it and publishes the page. Try another leaves the day open for the next timer. Skip today closes it.

Nothing goes to readers without that approval.

## Commands

```sh
pnpm build:lib                                  # at the root, first
pnpm --filter @howells/hairline-daily dev       # http://localhost:8788/daily; needs .dev.vars
pnpm --filter @howells/hairline-daily test
pnpm --filter @howells/hairline-daily run deploy    # applies D1 migrations, then deploys
curl "http://localhost:8788/__scheduled"        # runs the morning locally
```

`.dev.vars` holds `RESEND_API_KEY`, `SIGNING_KEY` and `APPROVER_EMAIL`; in production they are Worker secrets.

## Boundaries

- The Resend account is shared with other newsletters. Always send to `RESEND_SEGMENT_ID` with `RESEND_TOPIC_ID`, and never set a contact's `unsubscribed` to false: that would put them back on every list.
- Local runs call the real model and the real Resend. The model costs money: `MAX_TOKENS` in `desk.ts` holds a run to about 15 cents, and `RUNS_A_MONTH` in `editions.ts` holds a month under $10. Ask before raising either or choosing a dearer model.
- `BAR` and `GRIM` in `interest.ts` were set on Clef 2's own answers. Changing the model or a question means trying them again on real pitches.
- Wikipedia, Open-Meteo and the other sources are free services: one request at a time.
