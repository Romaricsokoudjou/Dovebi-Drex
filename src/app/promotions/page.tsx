import { redirect } from 'next/navigation';
/* Les produits ne s'affichent que dans leurs rayons : les promotions y sont signalées sur chaque produit. */
export default function Promos() { redirect('/rayons'); }
