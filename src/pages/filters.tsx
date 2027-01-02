import { useEffect, useEffectEvent, useRef } from "react";
import type { Ref } from "react";

import { optionsFor } from "../gallery/catalog";
import type { Filters, Field } from "../gallery/catalog";

const focus =
  "focus-visible:outline-muted focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-solid";

const resetStyle = `cursor-pointer text-left underline underline-offset-4 ${focus}`;

const Chevron = () => (
  <svg
    aria-hidden="true"
    className="text-muted shrink-0"
    height="5"
    viewBox="0 0 8 5"
    width="8"
  >
    <path
      d="m.5.5 3.5 3.5 3.5-3.5"
      fill="none"
      stroke="currentColor"
      strokeWidth=".75"
    />
  </svg>
);

interface MenuProps {
  title: string;
  placeholder: string;
  field: Field;
  filter: Filters;
  onChange: (filter: Filters) => void;
  ref?: Ref<HTMLSelectElement>;
}

const Menu = ({
  title,
  placeholder,
  field,
  filter,
  onChange,
  ref,
}: MenuProps) => {
  const choices = optionsFor(field, filter);
  const value = filter[field];
  const current = choices.find((option) => option.value === value);

  return (
    <label
      className={`flex min-h-13 items-center border-b md:min-h-11 md:gap-3 md:border-0 ${value === undefined ? "border-l5" : "border-ink"}`}
    >
      <span className="text-muted w-22 shrink-0 md:w-auto">{title}</span>
      <span
        className={`relative flex h-8 min-w-0 flex-1 items-center justify-between gap-2 md:border-b ${value === undefined ? "border-l5" : "border-ink font-medium"}`}
      >
        <span
          aria-hidden="true"
          className="md:text-small text-control truncate"
        >
          {current?.label ?? placeholder}
        </span>
        <Chevron />
        <select
          className="peer md:text-small text-control absolute inset-x-0 top-1/2 h-11 w-full -translate-y-1/2 cursor-pointer opacity-0"
          onChange={(e) => {
            onChange({ ...filter, [field]: e.target.value || undefined });
          }}
          ref={ref}
          value={value ?? ""}
        >
          <option value="">{placeholder}</option>
          {choices.map((option) => (
            <option
              disabled={option.count === 0 && value !== option.value}
              key={option.value}
              value={option.value}
            >
              {option.label} ({option.count})
            </option>
          ))}
        </select>
        <span
          aria-hidden="true"
          className="peer-focus-visible:outline-muted pointer-events-none absolute inset-0 peer-focus-visible:outline-1 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-solid"
        />
      </span>
    </label>
  );
};

const Rows = (props: {
  filter: Filters;
  onChange: (next: Filters) => void;
}) => {
  const filled = props.filter.rows !== undefined;

  return (
    <div
      className={`flex min-h-13 items-center gap-3 border-b md:min-h-11 md:border-0 ${filled ? "border-ink" : "border-l5"}`}
    >
      <label className="flex min-h-11 min-w-0 flex-1 items-center md:gap-3">
        <span className="text-muted w-22 shrink-0 md:w-auto">Rows</span>
        <input
          aria-describedby="rows-help"
          className={`${focus} placeholder:text-text md:text-small text-control w-14 min-w-0 flex-1 tabular-nums md:h-8 md:border-b ${filled ? "border-ink font-medium" : "border-l5"}`}
          inputMode="numeric"
          onChange={(event) => {
            const text = event.target.value;
            const n = Number(text);
            props.onChange({
              ...props.filter,
              rows:
                /^\d+$/u.test(text) && Number.isSafeInteger(n) && n > 0
                  ? n
                  : undefined,
            });
          }}
          placeholder="Any"
          type="text"
          value={props.filter.rows ?? ""}
        />
      </label>
      <span className="text-muted text-tick shrink-0" id="rows-help">
        stated limits only
      </span>
    </div>
  );
};

const Empty = ({ hasRows, reset }: { hasRows: boolean; reset: () => void }) => (
  <main className="text-small px-6 py-10 md:px-10">
    <p>No example matches all of these.</p>
    <p className="text-muted mt-1">
      {hasRows ? "Clear Rows" : "Change a filter"}, or build your own from the
      kit.
    </p>
    <div className="mt-3 flex flex-wrap items-center gap-x-6">
      <button
        className={`${resetStyle} min-h-11`}
        onClick={reset}
        type="button"
      >
        Reset filters
      </button>
      <a
        className={`${resetStyle} inline-flex min-h-11 items-center`}
        href="#/kit"
      >
        Browse the kit
      </a>
    </div>
  </main>
);

interface BarProps {
  filter: Filters;
  onChange: (filter: Filters) => void;
  count: number;
  total: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export const FilterBar = ({
  filter,
  onChange,
  count,
  total,
  open,
  onOpenChange,
}: BarProps) => {
  const toggle = useRef<HTMLButtonElement>(null);
  const first = useRef<HTMLSelectElement>(null);

  const active = Object.values(filter).filter(
    (value) => value !== undefined
  ).length;

  const summary = `${count}${active > 0 ? ` of ${total}` : ""} examples`;

  const closeFilters = useEffectEvent(() => {
    onOpenChange(false);
  });

  useEffect(() => {
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented) {
        closeFilters();
        toggle.current?.focus();
      }
    };

    if (open) {
      document.addEventListener("keydown", close);
    }

    return () => {
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  const reset = () => {
    onChange({});

    if (toggle.current !== null && toggle.current.offsetWidth > 0) {
      toggle.current.focus();
    } else {
      first.current?.focus();
    }
  };

  return (
    <>
      <section aria-label="Filter examples" className="text-small text-text">
        <div className="border-rule flex h-13 items-center justify-between border-b px-6 md:hidden">
          <button
            aria-controls="example-filters"
            aria-expanded={open}
            className={`${focus} flex min-h-11 items-center gap-2`}
            onClick={() => {
              onOpenChange(!open);
            }}
            ref={toggle}
            type="button"
          >
            {active > 0 ? `Filter · ${active}` : "Filter"}
            <Chevron />
          </button>
          <span aria-live="polite" className="text-muted tabular-nums">
            {summary}
          </span>
        </div>
        <div
          className={`border-rule border-b px-6 pb-2 md:flex md:min-h-16 md:flex-wrap md:items-center md:gap-x-12 md:px-10 md:py-2 ${open ? "block" : "hidden"}`}
          id="example-filters"
        >
          <Menu
            field="job"
            filter={filter}
            onChange={onChange}
            placeholder="Any"
            ref={first}
            title="Question"
          />
          <Menu
            field="shape"
            filter={filter}
            onChange={onChange}
            placeholder="Any shape"
            title="Data"
          />
          <Rows filter={filter} onChange={onChange} />
          <Menu
            field="route"
            filter={filter}
            onChange={onChange}
            placeholder="Any way"
            title="Build"
          />
          <span
            aria-live="polite"
            className="text-muted ml-auto hidden tabular-nums md:block"
          >
            {summary}
          </span>
          {active > 0 ? (
            <button
              className={`${resetStyle} h-12 md:-ml-6 md:h-11`}
              onClick={reset}
              type="button"
            >
              Reset
            </button>
          ) : null}
        </div>
      </section>
      {count === 0 ? (
        <Empty hasRows={filter.rows !== undefined} reset={reset} />
      ) : null}
    </>
  );
};
