import { dayTickLabels } from "../../lib/format";
import { XLabels } from "../text";
import type { Reading } from "./daily-readings";
import type { Frame } from "./line-frame";

/** Room the opening date needs before the first Monday's label, px. */
const DATE_ROOM = 44;

/** The opening day and each Monday, the month printed on the first and where it changes. */
export const DayAxis = ({
  frame,
  readings,
}: {
  frame: Frame;
  readings: Reading[];
}) => {
  const mondays = readings.flatMap((r, i) =>
    r.date.getUTCDay() === 1 ? [i] : []
  );

  const opens =
    mondays.length === 0 || frame.x(mondays[0]) - frame.x(0) >= DATE_ROOM;

  const days = opens && readings.length > 0 ? [0, ...mondays] : mondays;
  const labels = dayTickLabels(days.map((i) => readings[i].date));

  return (
    <XLabels
      ticks={days.map((i, k) => ({ label: labels[k], x: frame.x(i) }))}
      y={frame.floor + 20}
    />
  );
};
