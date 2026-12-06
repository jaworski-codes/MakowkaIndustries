// Mirrors VALIDITY_MINUTES in main/signer.ts (main checks every value it gets; a test keeps the two lists equal).
export const VALIDITY_OPTIONS = [
  { minutes: 30, label: '30 min' },
  { minutes: 60, label: '1 h' },
] as const;

export type ValidMinutes = (typeof VALIDITY_OPTIONS)[number]['minutes'];

export const DEFAULT_VALID_MINUTES: ValidMinutes = 60;
