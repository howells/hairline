---
"@howells/hairline": minor
---

Charts print only what they are given. Units, nouns, periods and labels that belonged to the gallery's data ("%", "$", "MPs", "k moves") are no longer built in: values default to plain grouped numbers, and each chart takes `format`, `unit`, `noun`, `labels` or `periods` where it needs words. Most charts also take `title`, their accessible name.

`Violin`'s `unit` is now the unit of what it measures; what is counted is `noun`. If you passed `unit` to `Violin`, rename it.

Props that drew nothing are gone: `aside`, `notes`, `events` and `annotation` on the barcode, almanac and calendar charts.
