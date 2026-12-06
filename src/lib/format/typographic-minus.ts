/**
 * A signed figure with its minus written as the typographic one (U+2212), as the design system
 * writes every difference. Intl writes a hyphen-minus, in Spanish and English alike; screen readers
 * say both as "minus".
 */
export function typographicMinus(text: string): string {
  return text.replace(/-/gu, "−");
}
