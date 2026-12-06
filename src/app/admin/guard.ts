import { redirect } from 'next/navigation';
import { can, currentUser } from '@/server/auth';
export async function guard(perm: string) { const u = await currentUser(); if (!u || !can(u, perm)) redirect('/admin'); return u; }
