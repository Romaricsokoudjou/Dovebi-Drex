import { NextResponse } from 'next/server';
import { logout } from '@/server/auth';
import { baseUrl } from '@/server/util';
export async function POST() { await logout(); return NextResponse.redirect(baseUrl() + '/', { status: 303 }); }
