import { createContext } from "react";

// Static media have no ResizeObserver, scroll event or hydration. A facet
// narrows the available width for the drawings inside its own cell.
export const PrintWidth = createContext<number | undefined>(undefined);
