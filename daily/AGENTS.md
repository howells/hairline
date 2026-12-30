# Hairline Daily

A Cloudflare Worker that looks for one odd chart each morning, publishes approved editions at `hairline.danielhowells.com/daily` and emails them to readers through Resend. Vercel passes `/daily` to it (`vercel.json` at the root).

## A day

1. A timer (`wrangler.jsonc`) runs every 15 minutes from 06:00 to 10:45 UTC. `src/morning.ts` claims the day if it has no edition yet, up to three tries.
2. `src/newsroom/pitches.ts` pitches ten ideas from tables and ten from patterns in time. Clef 2 scores them and `desk.ts` takes up to eight to free public data (`sources.ts`, `wikipedia-table.ts`). The desk uses `browse-drawings` to look up Hairline gallery entries by job, data shape or ID, plus the peak-and-run and weekday-exceptions compositions. After looking up specific drawings it can test several against the full SELECT result with `run-query`, file one or stop. The final part of the budget is reserved for queries and filing. To file, it names a drawing, gives the query and sets the units, labels and permitted marks. `chart.ts` validates D1's rows with the shared selector and chart contracts or the drawing's recipe in `src/edition` at the root. The editor chooses among valid drawings. `figures.ts` checks every number in the words against the data.
3. After fact checking, `interest.ts` rejects grim or weak finished headlines. It then checks whether the plotted values, labels and units show what makes the headline interesting. Both interest and visibility must reach 0.50. The desk keeps looking within its budget. An empty attempt leaves the next timer free to try again. The last one skips the day quietly. Browser Run draws the email PNG and checks the email, phone and desktop layouts together. A missing label, clipping, text collision or missing accessible table rejects the drawing. A broken capture fails the run. Only a qualifying picture goes to `APPROVER_EMAIL` with a signed link.
4. On the review page: Send it drafts a Resend broadcast, sends it and publishes the page. Try another leaves the day open for the next timer. Skip today closes it.

Nothing goes to readers without that approval.

## Commands

```sh
pnpm build:lib                                  # at the root, first
pnpm --filter @howells/hairline-daily dev       # http://localhost:8788/daily; needs .dev.vars
pnpm --filter @howells/hairline-daily test
# Offline render check after a site build. Set DAILY_PROOF to a local output directory.
DAILY_PROOF="$proof_dir" pnpm --dir daily exec vitest run tests/gallery.test.ts
pnpm --filter @howells/hairline-daily run deploy    # applies D1 migrations, then deploys
curl "http://localhost:8788/__scheduled"        # runs the morning locally
```

`.dev.vars` holds `RESEND_API_KEY`, `SIGNING_KEY` and `APPROVER_EMAIL`; in production they are Worker secrets.

## Boundaries

- The Resend account is shared with other newsletters. Always send to `RESEND_SEGMENT_ID` with `RESEND_TOPIC_ID`, and never set a contact's `unsubscribed` to false: that would put them back on every list.
- Local runs call the real model and the real Resend. The model costs money: `MAX_TOKENS` in `desk.ts` holds a run to about 15 cents, and `RUNS_A_MONTH` in `editions.ts` holds a month under $10. Ask before raising either or choosing a dearer model.
- `BAR`, `GRIM` and `VISIBLE` in `interest.ts` were set on Clef 2's own answers. Changing the model or a question means trying them again on real pitches and finished charts.
- Wikipedia, Open-Meteo and the other sources are free services: one request at a time.
