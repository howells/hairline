import { CircularGraph } from "../charts/big/circular-graph";
import { ForceGalaxy } from "../charts/big/force-galaxy";
import { ThreadTriptych } from "../charts/big/thread-triptych";
import type { bigSchemas } from "../schema/catalogue/big";
import { resolveFormat } from "../schema/format";
import type { Renderers } from "./types";

export const bigCharts = {
  "circular-bead-graph": (p) => (
    <CircularGraph {...p} format={resolveFormat(p.format)} />
  ),
  "force-galaxy": (p) => (
    <ForceGalaxy {...p} format={resolveFormat(p.format)} />
  ),
  "thread-triptych": (p) => <ThreadTriptych {...p} />,
} satisfies Renderers<typeof bigSchemas>;
