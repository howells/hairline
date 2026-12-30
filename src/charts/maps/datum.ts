export interface StateDatum {
  /** USPS postal code, e.g. "CA". */
  state: string;
  value: number;
}

export interface CountryDatum {
  /** Short code printed on the map when labelled. */
  code?: string;
  /** Natural Earth short name, as in world-atlas ("United States of America", "Dem. Rep. Congo"). */
  country: string;
  /** Label offset from the country's centre in px, drawn with a leader. */
  dx?: number;
  dy?: number;
  value: number;
}
