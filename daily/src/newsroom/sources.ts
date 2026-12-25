// The free public data the desk can fetch. Each source turns a small request
// into plain rows, with the title and link a reader can check it by.
import { tool } from "ai";
import { z } from "zod";

import { keep } from "./datasets";
import type { Dataset, Datasets, Row } from "./datasets";
import { fetchJson } from "./fetch-json";
import {
  listTables,
  searchArticles,
  searchWikidata,
  wikipediaTable,
} from "./wikipedia-table";

const day = z.iso.date().describe("YYYY-MM-DD");
const compact = (date: string) => date.replaceAll("-", "");

const name = z
  .string()
  .regex(/^[a-z][a-z0-9_]{2,30}$/u)
  .describe("What to call the dataset: its table name in SQL, snake_case.");

/** Runs one request after another, so a free service is never flooded. */
const inTurn = async <T>(
  items: readonly T[],
  run: (item: T) => Promise<Row[]>
) => {
  const rows: Row[] = [];

  for (const item of items) {
    // oxlint-disable-next-line no-await-in-loop, react-doctor/async-await-in-loop -- one at a time is the point
    rows.push(...(await run(item)));
  }

  return rows;
};

const viewsSchema = z.object({
  items: z.array(z.object({ timestamp: z.string(), views: z.number() })),
});

const wikipediaViews = async (input: {
  articles: string[];
  end: string;
  start: string;
}): Promise<Dataset> => ({
  rows: await inTurn(input.articles, async (article) => {
    const title = encodeURIComponent(article.replaceAll(" ", "_"));

    const { items } = await fetchJson(
      `https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/en.wikipedia/all-access/user/${title}/daily/${compact(input.start)}/${compact(input.end)}`,
      viewsSchema
    );

    return items.map(({ timestamp, views }) => ({
      article,
      date: `${timestamp.slice(0, 4)}-${timestamp.slice(4, 6)}-${timestamp.slice(6, 8)}`,
      views,
    }));
  }),
  source: {
    title: "Wikimedia pageviews",
    url: `https://pageviews.wmcloud.org/?project=en.wikipedia.org&start=${input.start}&end=${input.end}&pages=${input.articles.map((a) => encodeURIComponent(a.replaceAll(" ", "_"))).join("|")}`,
  },
});

const topSchema = z.object({
  items: z.array(
    z.object({
      articles: z.array(
        z.object({ article: z.string(), rank: z.number(), views: z.number() })
      ),
    })
  ),
});

export const wikipediaTop = async (date: string): Promise<Dataset> => {
  const { items } = await fetchJson(
    `https://wikimedia.org/api/rest_v1/metrics/pageviews/top/en.wikipedia/all-access/${date.replaceAll("-", "/")}`,
    topSchema
  );

  return {
    rows: items
      .values()
      .flatMap(({ articles }) => articles)
      .filter(({ article }) => !/^(?:Main_Page|[A-Z]\w+:)/u.test(article))
      .take(200)
      .map(({ article, views }) => ({
        article: article.replaceAll("_", " "),
        views,
      }))
      .toArray(),
    source: {
      title: "Wikimedia pageviews, most viewed articles",
      url: `https://pageviews.wmcloud.org/topviews/?project=en.wikipedia.org&date=${date}`,
    },
  };
};

const WEATHER = [
  "temperature_2m_max",
  "temperature_2m_min",
  "temperature_2m_mean",
  "precipitation_sum",
  "snowfall_sum",
  "sunshine_duration",
  "wind_gusts_10m_max",
] as const;

const weatherSchema = z.object({
  daily: z
    .object({ time: z.array(z.string()) })
    .catchall(z.array(z.union([z.number(), z.string(), z.null()]))),
});

const weather = async (input: {
  end: string;
  places: { latitude: number; longitude: number; name: string }[];
  start: string;
  variable: (typeof WEATHER)[number];
}): Promise<Dataset> => ({
  rows: await inTurn(input.places, async (place) => {
    const query = new URLSearchParams({
      daily: input.variable,
      end_date: input.end,
      latitude: String(place.latitude),
      longitude: String(place.longitude),
      start_date: input.start,
      timezone: "auto",
    });

    const { daily } = await fetchJson(
      `https://archive-api.open-meteo.com/v1/archive?${query.toString()}`,
      weatherSchema
    );

    return daily.time.map((date, i) => ({
      date,
      place: place.name,
      value: daily[input.variable]?.[i] ?? null,
    }));
  }),
  source: {
    title: "Open-Meteo historical weather (ERA5)",
    url: "https://open-meteo.com/en/docs/historical-weather-api",
  },
});

const quakeSchema = z.object({
  features: z.array(
    z.object({
      geometry: z.object({
        coordinates: z.tuple([z.number(), z.number(), z.number().nullable()]),
      }),
      properties: z.object({
        mag: z.number().nullable(),
        place: z.string().nullable(),
        time: z.number(),
      }),
    })
  ),
});

const earthquakes = async (input: {
  end: string;
  minMagnitude: number;
  start: string;
}): Promise<Dataset> => {
  const query = `starttime=${input.start}&endtime=${input.end}&minmagnitude=${input.minMagnitude}`;

  const { features } = await fetchJson(
    `https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&${query}`,
    quakeSchema
  );

  return {
    rows: features.map(({ geometry, properties }) => ({
      date: new Date(properties.time).toISOString().slice(0, 10),
      depth_km: geometry.coordinates[2],
      latitude: geometry.coordinates[1],
      longitude: geometry.coordinates[0],
      magnitude: properties.mag,
      place: properties.place,
    })),
    source: {
      title: "U.S. Geological Survey earthquake catalog",
      url: "https://earthquake.usgs.gov/earthquakes/search/",
    },
  };
};

const demandSchema = z.object({
  data: z.array(
    z.object({
      initialDemandOutturn: z.number().nullable(),
      settlementDate: z.string(),
      settlementPeriod: z.number(),
    })
  ),
});

const clock = (period: number) =>
  `${String(Math.floor((period - 1) / 2)).padStart(2, "0")}:${period % 2 === 0 ? "30" : "00"}`;

const britishElectricity = async (input: {
  dates: string[];
}): Promise<Dataset> => ({
  rows: await inTurn(input.dates, async (date) => {
    const { data } = await fetchJson(
      `https://data.elexon.co.uk/bmrs/api/v1/demand/outturn?settlementDateFrom=${date}&settlementDateTo=${date}&format=json`,
      demandSchema
    );

    return data.map((row) => ({
      date: row.settlementDate,
      half_hour: row.settlementPeriod,
      megawatts: row.initialDemandOutturn,
      time: clock(row.settlementPeriod),
    }));
  }),
  source: {
    title: "Elexon, Great Britain electricity demand",
    url: "https://bmrs.elexon.co.uk/demand-outturn",
  },
});

const AU_IN_MOON_DISTANCES = 389.17;

const asteroidSchema = z.object({
  data: z.array(z.array(z.string().nullable())).optional(),
  fields: z.array(z.string()).optional(),
});

const asteroids = async (input: {
  end: string;
  start: string;
}): Promise<Dataset> => {
  const { data = [], fields = [] } = await fetchJson(
    `https://ssd-api.jpl.nasa.gov/cad.api?date-min=${input.start}&date-max=${input.end}&dist-max=0.05`,
    asteroidSchema
  );

  const at = (row: (string | null)[], field: string) =>
    row[fields.indexOf(field)] ?? null;

  return {
    rows: data.map((row) => ({
      absolute_magnitude: Number(at(row, "h")),
      distance_moons: Number(at(row, "dist")) * AU_IN_MOON_DISTANCES,
      name: at(row, "des"),
      speed_km_s: Number(at(row, "v_rel")),
      when: at(row, "cd"),
    })),
    source: {
      title: "NASA/JPL close approaches",
      url: "https://cneos.jpl.nasa.gov/ca/",
    },
  };
};

const sightingSchema = z.object({
  results: z.object({ month_of_year: z.record(z.string(), z.number()) }),
});

const wildlife = async (input: { species: string[] }): Promise<Dataset> => ({
  rows: await inTurn(input.species, async (species) => {
    const { results } = await fetchJson(
      `https://api.inaturalist.org/v1/observations/histogram?taxon_name=${encodeURIComponent(species)}&date_field=observed&interval=month_of_year&quality_grade=research`,
      sightingSchema
    );

    return Object.entries(results.month_of_year).map(([month, sightings]) => ({
      month: Number(month),
      sightings,
      species,
    }));
  }),
  source: {
    title: "iNaturalist observations",
    url: `https://www.inaturalist.org/observations?taxon_name=${encodeURIComponent(input.species[0] ?? "")}`,
  },
});

const sparqlSchema = z.object({
  results: z.object({
    bindings: z.array(
      z.record(
        z.string(),
        z.object({ datatype: z.string().optional(), value: z.string() })
      )
    ),
  }),
});

const NUMERIC = /#(?:decimal|integer|double|float)$/u;

const wikidata = async (input: { sparql: string }): Promise<Dataset> => {
  const { results } = await fetchJson(
    `https://query.wikidata.org/sparql?format=json&query=${encodeURIComponent(input.sparql)}`,
    sparqlSchema
  );

  const columns = [
    ...new Set(results.bindings.flatMap((row) => Object.keys(row))),
  ];

  return {
    rows: results.bindings.map((row) =>
      Object.fromEntries(
        columns.map((column) => {
          const cell = row[column];

          if (cell === undefined) {
            return [column, null];
          }

          return [
            column,
            NUMERIC.test(cell.datatype ?? "") ? Number(cell.value) : cell.value,
          ];
        })
      )
    ),
    source: {
      title: "Wikidata",
      url: `https://query.wikidata.org/#${encodeURIComponent(input.sparql)}`,
    },
  };
};

const bankSchema = z.tuple([
  z.object({ total: z.number() }),
  z
    .array(
      z.object({
        country: z.object({ value: z.string() }),
        date: z.string(),
        value: z.number().nullable(),
      })
    )
    .nullable(),
]);

const worldBank = async (input: {
  countries: string[];
  end: number;
  indicator: string;
  start: number;
}): Promise<Dataset> => {
  const [, rows] = await fetchJson(
    `https://api.worldbank.org/v2/country/${input.countries.join(";")}/indicator/${input.indicator}?format=json&date=${input.start}:${input.end}&per_page=5000`,
    bankSchema
  );

  return {
    rows: (rows ?? []).map((row) => ({
      country: row.country.value,
      value: row.value,
      year: Number(row.date),
    })),
    source: {
      title: "World Bank Open Data",
      url: `https://data.worldbank.org/indicator/${input.indicator}`,
    },
  };
};

/** A tool that fetches one source into the day's datasets, or says why it couldn't. */
const source = <T extends { name: string }>(
  datasets: Datasets,
  description: string,
  inputSchema: z.ZodType<T>,
  run: (input: T) => Promise<Dataset>
) =>
  tool({
    description,
    execute: async (input: T) => {
      try {
        return keep(datasets, input.name, await run(input));
      } catch (error) {
        return { error: String(error).slice(0, 600) };
      }
    },
    inputSchema,
  });

/** A tool that looks something up without keeping a dataset. */
const lookup = <T, R>(
  description: string,
  inputSchema: z.ZodType<T>,
  run: (input: T) => Promise<R>
) =>
  tool({
    description,
    execute: async (input: T) => {
      try {
        return { found: await run(input) };
      } catch (error) {
        return { error: String(error).slice(0, 600) };
      }
    },
    inputSchema,
  });

export const sourceTools = (datasets: Datasets) => ({
  "asteroid-passes": source(
    datasets,
    "Asteroids passing near Earth, past or upcoming: distance in Moon distances, speed.",
    z.object({ end: day, name, start: day }),
    asteroids
  ),
  "british-electricity": source(
    datasets,
    "Great Britain's electricity demand each half hour, on up to 10 dates. Good for what a whole country did at once: kettles, matches, Christmas dinner.",
    z.object({ dates: z.array(day).min(1).max(10), name }),
    britishElectricity
  ),
  earthquakes: source(
    datasets,
    "Every recorded earthquake in a period. Keep the magnitude at 4.5 or more over a year.",
    z.object({ end: day, minMagnitude: z.number().min(1), name, start: day }),
    earthquakes
  ),
  "find-wikidata-id": lookup(
    "Wikidata's ids for a thing (item) or a relation (property). Look ids up before writing SPARQL.",
    z.object({ type: z.enum(["item", "property"]), words: z.string() }),
    async ({ type, words }) => await searchWikidata(words, type)
  ),
  "find-wikipedia-article": lookup(
    "Search English Wikipedia for article titles, such as list of Christmas number ones.",
    z.object({ words: z.string() }),
    async ({ words }) => await searchArticles(words)
  ),
  "list-wikipedia-tables": lookup(
    "The tables in a Wikipedia article: each one's number, heading, row count and first row.",
    z.object({ article: z.string() }),
    async ({ article }) => await listTables(article)
  ),
  weather: source(
    datasets,
    "Daily weather anywhere since 1940, up to about a week ago. Temperature in Celsius, rain in mm, snowfall in cm, sunshine in seconds, gusts in km/h.",
    z.object({
      end: day,
      name,
      places: z
        .array(
          z.object({
            latitude: z.number(),
            longitude: z.number(),
            name: z.string(),
          })
        )
        .min(1)
        .max(10),
      start: day,
      variable: z.enum(WEATHER),
    }),
    weather
  ),
  wikidata: source(
    datasets,
    "Facts from Wikidata by SPARQL: people, films, places, animals, inventions, sports. Look the Q and P ids up first, add the label service, and keep it narrow: queries stop after a minute. rdfs:label and ?xLabel columns come back as text, dates as ISO strings.",
    z.object({ name, sparql: z.string().max(3000) }),
    wikidata
  ),
  "wikipedia-table": source(
    datasets,
    "Fetch one table from a Wikipedia article, by the number list-wikipedia-tables gave it.",
    z.object({ article: z.string(), name, table: z.number().int().min(1) }),
    wikipediaTable
  ),
  "wikipedia-top": source(
    datasets,
    "The 200 most viewed English Wikipedia articles on one day, up to yesterday or the day before.",
    z.object({ date: day, name }),
    async ({ date }) => await wikipediaTop(date)
  ),
  "wikipedia-views": source(
    datasets,
    "Daily views of up to 14 English Wikipedia articles since July 2015, up to yesterday or the day before: what people were curious about, and when. Titles must be exact, with any disambiguation, such as Elf (film).",
    z.object({
      articles: z.array(z.string()).min(1).max(14),
      end: day,
      name,
      start: day,
    }),
    wikipediaViews
  ),
  "wildlife-sightings": source(
    datasets,
    "When in the year people record a species: iNaturalist sightings by month, all years together, worldwide.",
    z.object({ name, species: z.array(z.string()).min(1).max(10) }),
    wildlife
  ),
  "world-bank": source(
    datasets,
    "Yearly figures by country. Give ISO country codes and an exact indicator code, such as SP.POP.TOTL.",
    z.object({
      countries: z.array(z.string().length(3)).min(1).max(40),
      end: z.number().int(),
      indicator: z.string(),
      name,
      start: z.number().int(),
    }),
    worldBank
  ),
});
