---
"@howells/hairline": minor
---

Every chart's data is required. The charts outside the registry used to draw the gallery's own data when `data` (or `nodes`, `links`, `cells`, `feed`) was missing, so a host with an undefined payload showed someone else's numbers. They no longer do, and the package no longer carries that data into a bundle.

`note`, the old name for `unitNote`, is gone. Rename it.
