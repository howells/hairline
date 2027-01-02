import { useState } from "react";

import { filterAddress, readFilters } from "./gallery/filter-address";
import { ChartGrid, KitGrid, SingleChart } from "./pages/gallery";
import { Credits } from "./pages/sources";
import { PaletteSwitcher } from "./system/palette";
import { useRoute } from "./system/router";

const TopBar = () => (
  <header className="border-rule bg-paper grain sticky top-0 z-40 flex items-start justify-between gap-x-3 border-b px-4.5 py-2 sm:gap-x-6 md:px-10">
    <a
      className="text-text text-small inline-flex min-h-11 items-center font-semibold no-underline"
      href="#/"
    >
      Hairline
    </a>
    <div className="flex flex-wrap items-center justify-end gap-x-2 sm:gap-x-6">
      <nav className="flex items-center gap-1 sm:gap-2.5">
        <a
          className="text-muted text-small inline-flex min-h-11 min-w-11 items-center justify-center no-underline"
          href="#/kit"
        >
          Kit
        </a>
        <a
          className="text-muted text-small inline-flex min-h-11 min-w-11 items-center justify-center no-underline"
          href="#/sources"
        >
          Sources
        </a>
      </nav>
      <PaletteSwitcher />
    </div>
  </header>
);

const RouteContent = (props: {
  arg: string | undefined;
  section: string | undefined;
  hash: string;
  replace: (hash: string) => void;
  filtersOpen: boolean;
  handleFiltersOpen: (open: boolean) => void;
}) => {
  if (props.section === "chart" && props.arg !== undefined) {
    return <SingleChart id={props.arg} />;
  }

  if (props.section === "kit") {
    return <KitGrid />;
  }

  if (props.section === "sources") {
    return <Credits />;
  }

  return (
    <ChartGrid
      filter={readFilters(props.hash)}
      open={props.filtersOpen}
      onOpenChange={props.handleFiltersOpen}
      onChange={(filter) => {
        props.replace(filterAddress(filter));
      }}
    />
  );
};

export const App = () => {
  const { hash, replace } = useRoute();
  const [filtersOpen, setFiltersOpen] = useState(false);

  const [section, arg] = hash
    .replace(/^#\/?/u, "")
    .split("?")[0]
    .split("/")
    .filter(Boolean);

  return (
    <>
      <TopBar />
      <RouteContent
        arg={arg}
        filtersOpen={filtersOpen}
        hash={hash}
        replace={replace}
        section={section}
        handleFiltersOpen={setFiltersOpen}
      />
    </>
  );
};
