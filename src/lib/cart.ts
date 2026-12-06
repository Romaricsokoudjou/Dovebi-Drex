export type CartLine = { p: number; s: Record<string, string>; q: number };
export const CART_COOKIE = 'dv_cart';
export function parseCart(v?: string): CartLine[] {
  if (!v) return [];
  try { const a = JSON.parse(decodeURIComponent(v)); return Array.isArray(a) ? a.filter(l => Number.isInteger(l?.p) && Number.isInteger(l?.q) && l.q > 0 && l.q < 100).slice(0, 40) : []; } catch { return []; }
}
export const unitPrice = (base: number, variants: { k: string; o: ([string, number] | [string, number, number])[] }[], sel: Record<string, string>) =>
  variants.reduce((x, g) => { const o = g.o.find(o => o[0] === sel[g.k]); return x + (o ? o[1] : 0); }, base);
export const defaultSel = (variants: { k: string; o: ([string, number] | [string, number, number])[] }[]) => Object.fromEntries(variants.map(g => [g.k, (g.o.find(o => o[1] === 0) || g.o[0])[0]]));
