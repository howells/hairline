import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server.edge";

import { dayName } from "../dates";

import PAGE_CSS from "./page.css";
import HAIRLINE_CSS from "@howells/hairline/hairline.css";

export const FONT_URL =
  "https://fonts.googleapis.com/css2?family=Inter:opsz,wght@14..32,400..800&display=swap";

export interface PageDetails {
  body: ReactNode;
  /** The edition's date, shown in the header. */
  date?: string;
  description?: string;
  /** The share image's full address. */
  image?: string;
  /** Keeps private and one-off pages out of search and out of referrers. */
  private?: boolean;
  title: string;
}

const Shell = (props: PageDetails) => (
  <html className="hl-root" data-palette="pink" lang="en">
    <head>
      <meta charSet="utf-8" />
      <meta content="width=device-width, initial-scale=1" name="viewport" />
      <title>{props.title}</title>
      {props.description === undefined ? null : (
        <>
          <meta content={props.description} name="description" />
          <meta content={props.description} property="og:description" />
        </>
      )}
      <meta content={props.title} property="og:title" />
      {props.image === undefined ? null : (
        <meta content={props.image} property="og:image" />
      )}
      {props.private === true ? (
        <>
          <meta content="noindex" name="robots" />
          <meta content="no-referrer" name="referrer" />
        </>
      ) : null}
      <link href="/favicon.svg" rel="icon" type="image/svg+xml" />
      <link href="https://fonts.googleapis.com" rel="preconnect" />
      <link crossOrigin="" href="https://fonts.gstatic.com" rel="preconnect" />
      <link href={FONT_URL} rel="stylesheet" />
      <style
        // oxlint-disable-next-line react/no-danger -- our own two stylesheets
        dangerouslySetInnerHTML={{ __html: `${HAIRLINE_CSS}${PAGE_CSS}` }}
      />
    </head>
    <body>
      <header>
        <a href="/daily">Hairline Daily</a>
        {props.date === undefined ? null : (
          <time dateTime={props.date}>{dayName(props.date)}</time>
        )}
      </header>
      <main>{props.body}</main>
      <footer>
        <a href="/daily/archive">All charts</a>
        <a href="/">Drawn with Hairline</a>
      </footer>
    </body>
  </html>
);

export const renderPage = (details: PageDetails) =>
  `<!doctype html>${renderToStaticMarkup(<Shell {...details} />)}`;
