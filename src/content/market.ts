/**
 * The market model: total, serviceable and obtainable.
 *
 * The population figures are derived from GlobalData's AMD Epidemiology
 * Forecast to 2034; the values are BioPhotonix's own per-course licensing
 * model. The footnote says exactly that and should stay, because the two have
 * different standing: one is a licensed third-party forecast, the other is
 * the company's own commercial modelling.
 *
 * The scope is five European markets, and the TAM row names them, so the
 * figures cannot be read as global. There is deliberately no paragraph
 * accounting for the markets outside that scope. One used to be here, and it
 * volunteered a weakness — the largest market being closed to the company —
 * on a public page, ahead of any conversation in which it could be put in
 * context. Which markets are in the plan is stated; why the others are not is
 * a question for the room, and it should be asked before it is answered.
 *
 * `millions` is each tier's annual value, and it is what the figure draws:
 * the three rectangles are scaled so their AREA carries the value, and the
 * camera zooms between them. That is the whole argument of the graphic — the
 * obtainable market is a very small rectangle inside a very large one, which
 * is the case for the forecast being credible rather than the reverse.
 */

/**
 * Participating optometry practices by year five after CE marking (UK and EU).
 *
 * One constant, because the number is used three ways that have to agree: the
 * figure draws one dot per practice, the obtainable tier's readout names the
 * count, and the intro points the reader at the dots. Typed by hand in each
 * place it would drift the first time the forecast moved, and the one that
 * drifted would be an investor-facing number contradicting the dots beside it.
 */
export const PRACTICES = 1685;
const practices = PRACTICES.toLocaleString("en-GB");

export type Tier = {
  id: "tam" | "sam" | "som";
  abbr: string;
  label: string;
  people: string;
  /** The population figure alone, shown on the tier row at rest. */
  peopleShort: string;
  peopleNote: string;
  value: string;
  valueNote: string;
  /** Annual value in millions of pounds, used to scale the squares. */
  millions: number;
};

export const tiers: Tier[] = [
  {
    id: "tam",
    abbr: "TAM",
    label: "Total addressable market",
    people: "49.7 million",
    peopleShort: "49.7 million people",
    peopleNote:
      "people across the UK, Germany, France, Italy and Spain living with early or intermediate dry AMD, rising to 55.2 million by 2034",
    value: "£22.4bn",
    valueNote: "annual value",
    millions: 22_400,
  },
  {
    id: "sam",
    abbr: "SAM",
    label: "Serviceable addressable market",
    people: "1.67 million",
    peopleShort: "1.67 million people",
    peopleNote:
      "of those people are diagnosed, clinically suitable, and able to access privately funded care in community optometry",
    value: "£753m",
    valueNote: "annual value, of which the UK is £136 million across 302,000 people",
    millions: 753,
  },
  {
    id: "som",
    abbr: "SOM",
    label: "Serviceable obtainable market",
    people: "19,000 patients",
    peopleShort: "19,000 patients a year",
    peopleNote: `treated a year by year five after CE marking, across ${practices} participating optometry practices, with most returning for a further course every six months`,
    value: "£19.7m",
    valueNote: "annual recurring revenue by the end of year five (about £35m if practices average two new patients a month)",
    millions: 19.7,
  },
];

export const market = {
  eyebrow: "The opportunity",
  title: "A small share of a serviceable market is a substantial business.",
  /*
   * Says what the figure is and how to use it, and nothing that depends on
   * motion: the fly-through does not play under reduced motion and on a phone
   * the reader just uses the buttons. It states no share or ratio, because the
   * readout under the figure already prints the share of the tier above, and
   * it labels the practices as part of the year-five forecast, because
   * "participating practices" alone reads as practices that exist today.
   */
  intro: `Three markets drawn to scale by annual value. Use the three buttons below to zoom between them; close up, the smallest shows one dot for each of the ${practices} participating practices in the year-five forecast.`,
  footnote:
    "Population figures derived from GlobalData's AMD Epidemiology Forecast to 2034; values based on BioPhotonix's per-course licensing model.",
};
