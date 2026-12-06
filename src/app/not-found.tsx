import Link from 'next/link';
import { Empty } from '@/components/ui';
export default function NotFound() { return <div className="pg"><Empty icon="i-info" title="Page introuvable" text="Ce produit ou ce rayon n'est plus disponible."><Link className="btn pri" href="/">Retour à l&apos;accueil</Link></Empty></div>; }
