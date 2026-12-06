import Link from 'next/link';
export const PER = 50;
export const pageOf = (v?: string) => Math.max(1, Number(v) || 1);
export function Pager({ page, more, base }: { page: number; more: boolean; base: string }) {
  if (page === 1 && !more) return null;
  const sep = base.includes('?') ? '&' : '?';
  return <div style={{ display: 'flex', gap: 8, justifyContent: 'center', margin: '14px 0' }}>{page > 1 ? <Link className="btn sm" href={`${base}${sep}page=${page - 1}`}>Précédent</Link> : null}<span className="mut" style={{ alignSelf: 'center' }}>Page {page}</span>{more ? <Link className="btn sm" href={`${base}${sep}page=${page + 1}`}>Suivant</Link> : null}</div>;
}
