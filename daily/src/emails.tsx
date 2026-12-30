// The three emails: the day's chart, the same chart sent for approval, and the
// link that confirms an address. Styles are inline because mail apps drop the rest.
import type { CSSProperties, ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server.edge";

import { fullDate } from "./dates";
import type { Story } from "./story";

const PAPER = "#f1dfdc";
const INK = "#27201e";
const MUTED = "#6c605e";
const RULE = "#dccbc7";

const FONT =
  "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif";

/** Filled in by Resend, once per reader. */
const UNSUBSCRIBE = "{{{RESEND_UNSUBSCRIBE_URL}}}";

const quiet: CSSProperties = {
  color: MUTED,
  fontSize: 14,
  lineHeight: "21px",
  margin: 0,
};

const Email = (props: { children: ReactNode; preview: string }) => (
  <html lang="en">
    <head>
      <meta charSet="utf-8" />
      <meta content="width=device-width, initial-scale=1" name="viewport" />
      <meta content="light" name="color-scheme" />
    </head>
    <body style={{ backgroundColor: PAPER, margin: 0, padding: 0 }}>
      <div style={{ display: "none", maxHeight: 0, overflow: "hidden" }}>
        {props.preview}
      </div>
      <table
        cellPadding={0}
        cellSpacing={0}
        role="presentation"
        style={{ backgroundColor: PAPER, width: "100%" }}
      >
        <tbody>
          <tr>
            <td align="center" style={{ padding: "32px 20px 40px" }}>
              <table
                cellPadding={0}
                cellSpacing={0}
                role="presentation"
                style={{ maxWidth: 480, textAlign: "left", width: "100%" }}
              >
                <tbody>
                  <tr>
                    <td style={{ color: INK, fontFamily: FONT }}>
                      {props.children}
                    </td>
                  </tr>
                </tbody>
              </table>
            </td>
          </tr>
        </tbody>
      </table>
    </body>
  </html>
);

const Title = (props: { children: ReactNode }) => (
  <h1
    style={{
      fontSize: 26,
      fontWeight: 600,
      letterSpacing: "-0.02em",
      lineHeight: "31px",
      margin: 0,
    }}
  >
    {props.children}
  </h1>
);

const Button = (props: { children: ReactNode; href: string }) => (
  <a
    href={props.href}
    style={{
      backgroundColor: INK,
      color: PAPER,
      display: "inline-block",
      fontSize: 16,
      fontWeight: 500,
      lineHeight: "20px",
      padding: "12px 20px",
      textDecoration: "none",
    }}
  >
    {props.children}
  </a>
);

/** The chart, the headline, the caption: the same order as the page. */
const StoryBlock = (props: {
  date: string;
  image: string;
  link: string;
  story: Story;
}) => {
  const { headline, source, standfirst } = props.story;

  return (
    <>
      <p style={{ ...quiet, marginBottom: 20 }}>{fullDate(props.date)}</p>
      <a href={props.link} style={{ color: MUTED }}>
        {/* No height: with images off, it would hold a gap open above the headline. */}
        <img
          alt="Today’s chart. Its numbers are on the page this links to."
          src={props.image}
          style={{
            border: 0,
            display: "block",
            fontSize: 16,
            height: "auto",
            marginBottom: 28,
            width: "100%",
          }}
          width={480}
        />
      </a>
      <Title>{headline}</Title>
      <p
        style={{
          color: MUTED,
          fontSize: 16,
          lineHeight: "24px",
          margin: "12px 0 24px",
        }}
      >
        {standfirst}
      </p>
      <p style={quiet}>
        {source.note}{" "}
        <a href={source.url} style={{ color: MUTED }}>
          {source.title}
        </a>
      </p>
    </>
  );
};

const markup = (email: ReactNode) =>
  `<!doctype html>${renderToStaticMarkup(email)}`;

interface EditionDetails {
  date: string;
  image: string;
  link: string;
  story: Story;
}

const storyText = ({ link, story }: EditionDetails) =>
  `${story.headline}\n\n${story.standfirst}\n\nSee the chart: ${link}\n\n${story.source.note}\n${story.source.title}: ${story.source.url}`;

export const editionEmail = (details: EditionDetails) => ({
  html: markup(
    <Email preview={details.story.standfirst}>
      <StoryBlock {...details} />
      <p
        style={{
          ...quiet,
          borderTop: `1px solid ${RULE}`,
          marginTop: 32,
          paddingTop: 20,
        }}
      >
        Hairline Daily{" "}
        <a href={UNSUBSCRIBE} style={{ color: MUTED, marginLeft: 12 }}>
          Unsubscribe
        </a>
      </p>
    </Email>
  ),
  subject: details.story.headline,
  text: `${storyText(details)}\n\nUnsubscribe: ${UNSUBSCRIBE}`,
});

export const approvalEmail = (details: EditionDetails) => ({
  html: markup(
    <Email preview="Send it, try another or skip today">
      <p style={{ margin: "0 0 32px" }}>
        <Button href={details.link}>Review and send</Button>
      </p>
      <p style={{ ...quiet, marginBottom: 32 }}>{details.story.whyToday}</p>
      <StoryBlock {...details} />
    </Email>
  ),
  subject: `For approval: ${details.story.headline}`,
  text: `Review and send: ${details.link}\n\n${details.story.whyToday}\n\n${storyText(details)}`,
});

export const confirmEmail = (link: string) => ({
  html: markup(
    <Email preview="One tap and you’re on the list">
      <Title>Confirm your email</Title>
      <p
        style={{
          color: MUTED,
          fontSize: 16,
          lineHeight: "24px",
          margin: "12px 0 24px",
        }}
      >
        We’ll send you one odd chart on mornings when we find something worth
        sharing. If you didn’t ask for this, ignore it and you won’t hear from
        us again.
      </p>
      <Button href={link}>Confirm</Button>
    </Email>
  ),
  subject: "Confirm your email for Hairline Daily",
  text: `Confirm your email for Hairline Daily: ${link}\n\nWe’ll send you one odd chart on mornings when we find something worth sharing. If you didn’t ask for this, ignore it and you won’t hear from us again.`,
});
