/**
 * Number formats per language (concern 17). The MVP defines English only;
 * a later "Settings" page can let the user pick another format here.
 */
export type NumberFormat = {
  currencySymbol: string;
  /** Where the symbol goes: `$12,500` (before) or `12 500 $` (after). */
  symbolPosition: 'before' | 'after';
  thousands: string;
  decimal: string;
};

export const numberFormats: Record<string, NumberFormat> = {
  en: { currencySymbol: '$', symbolPosition: 'before', thousands: ',', decimal: '.' },
};
