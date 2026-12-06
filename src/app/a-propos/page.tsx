import Link from 'next/link';
import type { Metadata } from 'next';
import { getSite } from '@/server/settings';
import { PageTitle, VideoBlock } from '@/components/ui';
export const metadata: Metadata = { title: 'À propos' };
export default async function About() {
  const s = await getSite();
  return <div className="pg" style={{ maxWidth: 900 }}><PageTitle t="À propos" /><VideoBlock src={s.video} poster={s.poster} />
    <div className="prose"><h2>Dolvebi, la boutique qui vient vers vous</h2><p>Dolvebi réunit une marketplace de plus de 500 rayons, un programme d&apos;affiliation et un réseau de distributeurs. Chacun peut acheter, recommander les produits qu&apos;il aime et développer un réseau commercial, partout dans le monde.</p>
      <h2>Notre engagement</h2><p>Des produits neufs et garantis, des prix clairs, des paiements en ligne sécurisés via des partenaires internationaux, et des revenus qui proviennent exclusivement de ventes réelles.</p></div>
    <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 18 }}><Link className="btn pri" href="/rayons">Découvrir les rayons</Link><Link className="btn" href="/vendre">Vendre sur Dolvebi</Link></div></div>;
}
