// A valid payload is still only a candidate. Measurements come from the rendered SVG.
export const placement = (report: {
  clipped: readonly (string | null)[];
  missing: readonly string[];
  overlaps: readonly (readonly (string | null)[])[];
  overflow: number;
  rows: number;
  role: string | null;
  title: string | null;
  desc?: string | null;
}) => {
  if (report.clipped.length > 0) {
    return { reason: `Clipped label ${report.clipped[0]}`, result: "none" };
  }

  if (report.missing.length > 0) {
    return {
      reason: `Missing evidence labels ${report.missing.join(", ")}`,
      result: "none",
    };
  }

  if (report.overlaps.length > 0) {
    return {
      reason: `Overlapping labels ${report.overlaps[0].join(" and ")}`,
      result: "none",
    };
  }

  if (report.overflow > 1) {
    return { reason: "The chart runs outside its container.", result: "none" };
  }

  if (
    (report.title ?? "").trim() === "" ||
    (report.desc ?? "").trim() === "" ||
    report.role !== "img" ||
    report.rows === 0
  ) {
    return {
      reason: "Supply a name, description and accessible data table.",
      result: "none",
    };
  }

  return { result: "fits" };
};
