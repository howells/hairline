import { Chart } from "../chart";
import { shortDate } from "../dates";
import { desktop, phone } from "../sizes";
import type { Story } from "../story";

export const Signup = () => (
  <form action="/daily/signup" className="signup" method="post">
    <label htmlFor="email">Get Hairline Daily by email</label>
    <div className="row">
      <input
        autoCapitalize="none"
        autoComplete="email"
        enterKeyHint="done"
        id="email"
        maxLength={320}
        name="email"
        placeholder="you@example.com"
        required
        spellCheck={false}
        type="email"
      />
      <button type="submit">Sign up</button>
    </div>
  </form>
);

/** The chart first: people take in the picture, then the headline, then choose to read. */
export const StoryView = (props: { story: Story }) => {
  const { chart, headline, source, standfirst } = props.story;

  return (
    <article>
      <div className="chart narrow">
        <Chart chart={chart} id="n" {...phone} />
      </div>
      <div className="chart wide">
        <Chart chart={chart} id="w" {...desktop} />
      </div>
      <h1>{headline}</h1>
      <p className="standfirst">{standfirst}</p>
      <p className="source">
        {source.note} <a href={source.url}>{source.title}</a>
      </p>
    </article>
  );
};

export const EditionView = (props: { story: Story }) => (
  <>
    <StoryView story={props.story} />
    <Signup />
  </>
);

/** What /daily shows before the first chart is out. */
export const Welcome = () => (
  <>
    <h1>The first chart is on its way</h1>
    <Signup />
  </>
);

export const Archive = (props: {
  editions: { date: string; headline: string }[];
}) => (
  <>
    <h1>All charts</h1>
    <ul className="archive">
      {props.editions.map(({ date, headline }) => (
        <li key={date}>
          <a href={`/daily/${date}`}>
            <span>{headline}</span>
            <time dateTime={date}>{shortDate(date)}</time>
          </a>
        </li>
      ))}
    </ul>
    <Signup />
  </>
);

export const Message = (props: { detail?: string; title: string }) => (
  <>
    <h1>{props.title}</h1>
    {props.detail === undefined ? null : (
      <p className="standfirst">{props.detail}</p>
    )}
  </>
);

export const Confirm = (props: { email: string; token: string }) => (
  <form action="/daily/confirm" method="post">
    <h1>Get Hairline Daily by email</h1>
    <p className="standfirst">We’ll send each new chart to {props.email}.</p>
    <input name="token" type="hidden" value={props.token} />
    <div className="row">
      <button type="submit">Confirm</button>
    </div>
  </form>
);

export const Review = (props: { story: Story; token: string }) => (
  <>
    <StoryView story={props.story} />
    <form action="/daily/review" className="review" method="post">
      <input name="token" type="hidden" value={props.token} />
      <div className="row">
        <button name="decision" type="submit" value="send">
          Send it
        </button>
        <button className="quiet" name="decision" type="submit" value="again">
          Try another
        </button>
        <button className="quiet" name="decision" type="submit" value="skip">
          Skip today
        </button>
      </div>
    </form>
  </>
);
