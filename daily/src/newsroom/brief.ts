// What the desk reads first: the date, the news, and what the world looked up.
import { z } from "zod";

import { fullDate } from "../dates";
import { fetchJson, fetchText } from "./fetch-json";
import { wikipediaTop } from "./sources";

const FEEDS = [
  "https://feeds.bbci.co.uk/news/rss.xml",
  "https://feeds.bbci.co.uk/news/world/rss.xml",
  "https://www.theguardian.com/international/rss",
];

const featuredSchema = z.object({
  news: z.array(z.object({ story: z.string() })).optional(),
  onthisday: z
    .array(z.object({ text: z.string(), year: z.number().optional() }))
    .optional(),
});

const plain = (html: string) =>
  html
    .replaceAll(/<!\[CDATA\[|\]\]>|<[^>]+>/gu, "")
    .replaceAll("&amp;", "&")
    .replaceAll(/\s+/gu, " ")
    .trim();

const headlines = async (feed: string) => {
  const xml = await fetchText(feed);

  return [...xml.matchAll(/<item>.*?<title>(?<title>.*?)<\/title>/gsu)]
    .slice(0, 20)
    .map((match) => plain(match.groups?.title ?? ""));
};

export const daysBefore = (date: string, days: number) =>
  new Date(Date.parse(date) - days * 86_400_000).toISOString().slice(0, 10);

const list = (items: string[]) => items.map((item) => `- ${item}`).join("\n");

/** The morning's reading, as text. A source that is down is left out and named. */
export const readBrief = async (date: string, recent: string[]) => {
  const missing: string[] = [];

  const orMissing = async <T>(what: string, read: Promise<T>, none: T) => {
    try {
      return await read;
    } catch (error) {
      console.error(`Brief: ${what}`, error);
      missing.push(what);

      return none;
    }
  };

  const [featured, top, ...news] = await Promise.all([
    orMissing(
      "Wikipedia's front page",
      fetchJson(
        `https://api.wikimedia.org/feed/v1/wikipedia/en/featured/${date.replaceAll("-", "/")}`,
        featuredSchema
      ),
      {}
    ),
    orMissing(
      "most viewed articles",
      wikipediaTop(daysBefore(date, 2)).then(({ rows }) =>
        rows.slice(0, 40).map((row) => `${row.article} (${row.views})`)
      ),
      []
    ),
    ...FEEDS.map(async (feed) => await orMissing(feed, headlines(feed), [])),
  ]);

  return [
    `Today is ${fullDate(date)} (${date}).`,
    `Headlines this morning:\n${list([...new Set(news.flat())])}`,
    `In the news on Wikipedia:\n${list((featured.news ?? []).map(({ story }) => plain(story)))}`,
    `On this day:\n${list((featured.onthisday ?? []).slice(0, 25).map(({ text, year }) => `${year}: ${text}`))}`,
    `Most viewed on Wikipedia two days ago:\n${list(top)}`,
    recent.length === 0
      ? ""
      : `Recent headlines and drawings. Find a fresh subject and comparison. Never change a chart just for variety:\n${list(recent)}`,
    missing.length === 0 ? "" : `Unavailable today: ${missing.join(", ")}.`,
  ]
    .filter(Boolean)
    .join("\n\n");
};
