import { z } from "zod";

import { distinct, format, frame, name, value } from "./fields";
import { fifths } from "./map-breaks";

// Keep geometry out of the schema bundle. The catalogue test compares both sets with the atlas.
export const countries = [
  "Afghanistan",
  "Albania",
  "Algeria",
  "Angola",
  "Argentina",
  "Armenia",
  "Australia",
  "Austria",
  "Azerbaijan",
  "Bahamas",
  "Bangladesh",
  "Belarus",
  "Belgium",
  "Belize",
  "Benin",
  "Bhutan",
  "Bolivia",
  "Bosnia and Herz.",
  "Botswana",
  "Brazil",
  "Brunei",
  "Bulgaria",
  "Burkina Faso",
  "Burundi",
  "Cambodia",
  "Cameroon",
  "Canada",
  "Central African Rep.",
  "Chad",
  "Chile",
  "China",
  "Colombia",
  "Congo",
  "Costa Rica",
  "Croatia",
  "Cuba",
  "Cyprus",
  "Czechia",
  "Côte d'Ivoire",
  "Dem. Rep. Congo",
  "Denmark",
  "Djibouti",
  "Dominican Rep.",
  "Ecuador",
  "Egypt",
  "El Salvador",
  "Eq. Guinea",
  "Eritrea",
  "Estonia",
  "Ethiopia",
  "Falkland Is.",
  "Fiji",
  "Finland",
  "France",
  "Gabon",
  "Gambia",
  "Georgia",
  "Germany",
  "Ghana",
  "Greece",
  "Greenland",
  "Guatemala",
  "Guinea",
  "Guinea-Bissau",
  "Guyana",
  "Haiti",
  "Honduras",
  "Hungary",
  "Iceland",
  "India",
  "Indonesia",
  "Iran",
  "Iraq",
  "Ireland",
  "Israel",
  "Italy",
  "Jamaica",
  "Japan",
  "Jordan",
  "Kazakhstan",
  "Kenya",
  "Kosovo",
  "Kuwait",
  "Kyrgyzstan",
  "Laos",
  "Latvia",
  "Lebanon",
  "Lesotho",
  "Liberia",
  "Libya",
  "Lithuania",
  "Luxembourg",
  "Macedonia",
  "Madagascar",
  "Malawi",
  "Malaysia",
  "Mali",
  "Mauritania",
  "Mexico",
  "Moldova",
  "Mongolia",
  "Montenegro",
  "Morocco",
  "Mozambique",
  "Myanmar",
  "N. Cyprus",
  "Namibia",
  "Nepal",
  "Netherlands",
  "New Caledonia",
  "New Zealand",
  "Nicaragua",
  "Niger",
  "Nigeria",
  "North Korea",
  "Norway",
  "Oman",
  "Pakistan",
  "Palestine",
  "Panama",
  "Papua New Guinea",
  "Paraguay",
  "Peru",
  "Philippines",
  "Poland",
  "Portugal",
  "Puerto Rico",
  "Qatar",
  "Romania",
  "Russia",
  "Rwanda",
  "S. Sudan",
  "Saudi Arabia",
  "Senegal",
  "Serbia",
  "Sierra Leone",
  "Slovakia",
  "Slovenia",
  "Solomon Is.",
  "Somalia",
  "Somaliland",
  "South Africa",
  "South Korea",
  "Spain",
  "Sri Lanka",
  "Sudan",
  "Suriname",
  "Sweden",
  "Switzerland",
  "Syria",
  "Taiwan",
  "Tajikistan",
  "Tanzania",
  "Thailand",
  "Timor-Leste",
  "Togo",
  "Trinidad and Tobago",
  "Tunisia",
  "Turkey",
  "Turkmenistan",
  "Uganda",
  "Ukraine",
  "United Arab Emirates",
  "United Kingdom",
  "United States of America",
  "Uruguay",
  "Uzbekistan",
  "Vanuatu",
  "Venezuela",
  "Vietnam",
  "W. Sahara",
  "Yemen",
  "Zambia",
  "Zimbabwe",
  "eSwatini",
] as const;

export const states = [
  "AK",
  "AL",
  "AR",
  "AZ",
  "CA",
  "CO",
  "CT",
  "DC",
  "DE",
  "FL",
  "GA",
  "HI",
  "IA",
  "ID",
  "IL",
  "IN",
  "KS",
  "KY",
  "LA",
  "MA",
  "MD",
  "ME",
  "MI",
  "MN",
  "MO",
  "MS",
  "MT",
  "NC",
  "ND",
  "NE",
  "NH",
  "NJ",
  "NM",
  "NV",
  "NY",
  "OH",
  "OK",
  "OR",
  "PA",
  "RI",
  "SC",
  "SD",
  "TN",
  "TX",
  "UT",
  "VA",
  "VT",
  "WA",
  "WI",
  "WV",
  "WY",
] as const;

const state = z
  .enum(states)
  .describe(
    "USPS code for a state or DC. The projection excludes US territories."
  );

const country = z
  .enum(countries)
  .describe("Exact country name used by the atlas.");

const options = {
  ...frame,
  format,
  short: format,
  unit: name
    .optional()
    .describe("Unit of the observations for the key and tooltips."),
  emptyLabel: name.optional().describe("Key for regions with no observation."),
  highlight: z
    .union([name, z.array(name).max(12).refine(distinct)])
    .optional()
    .describe(
      "One or more observed region keys to label. Use an empty list for none."
    ),
  thresholds: z
    .tuple([value, value, value, value])
    .refine(
      (a) => a.every((v, i) => i === 0 || v > a[i - 1]),
      "Use four increasing boundaries."
    )
    .optional()
    .describe("Four increasing cut points for the five shades."),
};

const regionKeys = (keys: string[], highlight?: string | string[]) =>
  distinct(keys) &&
  (highlight === undefined ||
    [highlight].flat().every((k) => keys.includes(k)));

const unique =
  "Supply one value per region and highlight only observed regions.";

const validBreaks = (p: { data: { value: number }[]; thresholds?: number[] }) =>
  p.thresholds !== undefined ||
  distinct(fifths(p.data.map((row) => row.value)));

const tiedBreaks = {
  path: ["thresholds"],
  error:
    "The default shade boundaries coincide. Supply four increasing thresholds in the original unit.",
};

export const mapsSchemas = {
  "us-choropleth": z
    .strictObject({
      ...options,
      data: z
        .array(z.strictObject({ state, value }))
        .min(1)
        .max(states.length)
        .describe("US states by postal code. Omit missing regions."),
    })
    .refine(
      (p) =>
        regionKeys(
          p.data.map((d) => d.state),
          p.highlight
        ),
      unique
    )
    .refine(validBreaks, tiedBreaks),
  "world-choropleth": z
    .strictObject({
      ...options,
      data: z
        .array(
          z.strictObject({
            country,
            value,
            code: name
              .optional()
              .describe("Short label to print beside the country."),
          })
        )
        .min(1)
        .max(countries.length)
        .describe(
          "Atlas country names with comparable measurements. Omit missing countries."
        ),
    })
    .refine(
      (p) =>
        regionKeys(
          p.data.map((d) => d.country),
          p.highlight
        ),
      unique
    )
    .refine(validBreaks, tiedBreaks),
};
