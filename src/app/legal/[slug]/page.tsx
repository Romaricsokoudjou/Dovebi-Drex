import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { LEGAL, legalBody } from '@/lib/legal';
import { getPlan, getSite } from '@/server/settings';
import { PageTitle, Row } from '@/components/ui';
type P = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> { const s = (await params).slug, l = LEGAL.find(x => x[0] === s); return l ? { title: l[1] } : {}; }
export default async function Legal({ params }: P) {
  const k = (await params).slug, L = LEGAL.find(x => x[0] === k); if (!L) notFound();
  const [site, plan] = await Promise.all([getSite(), getPlan()]);
  const body = legalBody(k, { remise: site.remise, fees: site.fees, gens: plan.gens, distPct: plan.distPct, partnerFee: plan.partnerFee, partnerBonus: plan.partnerBonus, releaseDays: plan.releaseDays })!;
  return <div className="pg prose" style={{ maxWidth: 780 }}><PageTitle t={L[1]} /><h1 style={{ fontSize: 'clamp(24px,3vw,32px)', marginBottom: 6 }}>{L[1]}</h1>
    {body.map((p, i) => <div key={i}><h2>Article {i + 1}</h2><p>{p}</p></div>)}
    <div className="list" style={{ marginTop: 20 }}>{LEGAL.filter(x => x[0] !== k).map(([kk, t]) => <Row key={kk} href={`/legal/${kk}`} icon="i-check" title={t} />)}</div></div>;
}
