import { NextResponse } from 'next/server';
import { getPostInteractions } from '@/lib/interactions';
import { postExists } from '@/lib/api-utils';

export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';

export async function GET(
  _request: Request,
  { params }: { params: { slug: string } }
) {
  if (!postExists(params.slug)) {
    return NextResponse.json({ error: 'Post not found' }, { status: 404 });
  }
  try {
    const data = await getPostInteractions(params.slug);
    return NextResponse.json(data, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return NextResponse.json({ error: 'Failed to load interactions' }, { status: 500 });
  }
}
