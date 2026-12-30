import { useSyncExternalStore } from "react";
import type { ReactElement } from "react";

import { PrintWidth } from "../charts/print";
import { scoped } from "../charts/shared-options";
import { catalogue } from "../schema/catalogue";
import type { GalleryKind, Input } from "../schema/catalogue";
import { basicsCharts } from "./basics";
import { bigCharts } from "./big";
import { boardCharts } from "./board";
import { formsCharts } from "./forms";
import { glanceCharts } from "./glance";
import { lupiCharts } from "./lupi";
import { mapsCharts } from "./maps";
import { SourceTable } from "./table";

type Renderers = { [K in GalleryKind]: (props: Input<K>) => ReactElement };

const renderers: Renderers = {
  ...basicsCharts,
  ...bigCharts,
  ...boardCharts,
  ...formsCharts,
  ...glanceCharts,
  ...lupiCharts,
  ...mapsCharts,
};

const ownTables = new Set([
  "tick-rows",
  "arrow-plot",
  "pyramid",
  "bullet",
  "facets",
]);

const subscribe = () => () => null;
const client = () => false;
const server = () => true;

export interface Frame {
  animate?: "off";
  fit?: boolean;
  height?: number;
  idPrefix?: string;
  initialWidth?: number;
  width?: number;
}

export const Drawing = <K extends GalleryKind>({
  kind,
  props,
  initialWidth,
}: {
  kind: K;
  props: Input<K>;
  initialWidth?: number;
}) => {
  const first = useSyncExternalStore(subscribe, client, server);
  const width = props.width ?? (first ? initialWidth : undefined);
  const board = Object.hasOwn(boardCharts, kind);
  const { title, table, unitNote, idPrefix, fit } = props;
  const name = title ?? catalogue[kind].component;
  const draw = renderers[kind];

  return scoped(
    idPrefix,
    <section
      aria-label={name}
      className={board ? "surface-board" : undefined}
      style={{ width: fit === true ? "100%" : width }}
    >
      <PrintWidth.Provider value={width}>
        {draw({ ...props, unitNote: undefined })}
      </PrintWidth.Provider>
      {unitNote === undefined ? null : (
        <div className="text-tick text-muted mt-2 text-center">{unitNote}</div>
      )}
      {ownTables.has(kind) ? null : (
        <SourceTable caption={name} source={props} visible={table} />
      )}
    </section>
  );
};
