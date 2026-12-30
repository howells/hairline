import catalog from "./charts.json";
import kit from "./kit.json";

// Browsing uses known gallery treatments. Only a registry result is a payload contract.
export const browse = (filter: {
  job?: string;
  shape?: string;
  route?: string;
  rows?: number;
}) =>
  catalog.filter(
    (entry) =>
      (filter.job === undefined || entry.job === filter.job) &&
      (filter.shape === undefined || entry.shape === filter.shape) &&
      (filter.route === undefined || entry.route === filter.route) &&
      (filter.rows === undefined ||
        (entry.maxRows !== undefined &&
          filter.rows >= 1 &&
          filter.rows <= entry.maxRows))
  );

export const partsFor = (role: string) =>
  kit.filter((group) => group.role === role);
