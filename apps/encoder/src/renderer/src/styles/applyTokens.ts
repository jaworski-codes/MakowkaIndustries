import { colors, fonts, radii, severityColors } from '@fala/tokens';

const kebab = (s: string) => s.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

export function applyTokens(el: HTMLElement): void {
  for (const [k, v] of Object.entries(colors)) el.style.setProperty(`--c-${kebab(k)}`, v);
  for (const [k, v] of Object.entries(severityColors)) el.style.setProperty(`--s-${kebab(k)}`, v);
  for (const [k, v] of Object.entries(fonts)) el.style.setProperty(`--f-${kebab(k)}`, v);
  for (const [k, v] of Object.entries(radii)) el.style.setProperty(`--r-${kebab(k)}`, `${v}px`);
}
