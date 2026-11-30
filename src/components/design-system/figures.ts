import { useSummaryFormat } from "@/components/summary/summary-format";

/** The samples' figures, in euros and percentages, written as the app writes its own. */
export function useFigures() {
  const summary = useSummaryFormat();
  const cents = (euros: number) => Math.round(euros * 100);
  const percent = (value: number) => summary.percent(Math.round(value * 100));
  const euros = (value: number) => summary.euros(cents(value));
  const rate = (value: number) => summary.rate(cents(value));
  /** A difference always tells its sign, with the typographic minus. */
  const signed = (value: number, written: string) => `${value < 0 ? "−" : "+"}${written}`;
  return {
    percent,
    euros,
    rate,
    cents: (value: number) => summary.cents(cents(value)),
    hours: summary.hours,
    margin: (value: number, share: number) => `${euros(value)} · ${percent(share)}`,
    change: (value: number) => signed(value, euros(Math.abs(value))),
    rateChange: (value: number) => signed(value, rate(Math.abs(value))),
    hoursChange: (value: number) => signed(value, summary.hours(Math.abs(value))),
  };
}

export type Figures = ReturnType<typeof useFigures>;
