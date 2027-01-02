import { jobs, routes, shapes } from "./catalog";
import type { Filters } from "./catalog";

export const readFilters = (hash: string): Filters => {
  const query = hash.split("?")[1] ?? "";
  const params = new URLSearchParams(query);
  const filter: Filters = {};

  const fields = [
    ["question", "job", jobs],
    ["data", "shape", shapes],
    ["build", "route", routes],
  ] as const;

  for (const [param, field, choices] of fields) {
    const value = params.get(param);

    if (value !== null && Object.hasOwn(choices, value)) {
      filter[field] = value;
    }
  }

  const rows = params.get("rows") ?? "";
  const number = Number(rows);

  if (/^\d+$/u.test(rows) && Number.isSafeInteger(number) && number > 0) {
    filter.rows = number;
  }

  return filter;
};

export const filterAddress = (filter: Filters) => {
  const params = new URLSearchParams();

  if (filter.job !== undefined) {
    params.set("question", filter.job);
  }

  if (filter.shape !== undefined) {
    params.set("data", filter.shape);
  }

  if (filter.rows !== undefined) {
    params.set("rows", String(filter.rows));
  }

  if (filter.route !== undefined) {
    params.set("build", filter.route);
  }

  const query = params.toString();

  return `#/${query === "" ? "" : `?${query}`}`;
};
