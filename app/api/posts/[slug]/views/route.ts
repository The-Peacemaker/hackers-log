import { NextResponse } from 'next/server';
import { getViews, incrementViews } from '@/lib/interactions';
import { clientKey, postExists, rateLimit } from '@/lib/api-utils';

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
    const views = await getViews(params.slug);
    return NextResponse.json({ views }, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return NextResponse.json({ error: 'Failed to load views' }, { status: 500 });
  }
}

export async function POST(
  request: Request,
  { params }: { params: { slug: string } }
) {
  if (!postExists(params.slug)) {
    return NextResponse.json({ error: 'Post not found' }, { status: 404 });
  }
  const limit = rateLimit(`views:${clientKey(request)}:${params.slug}`, 30, 60_000);
  if (!limit.ok) {
    return NextResponse.json(
      { error: 'Too many view events — slow down.' },
      { status: 429, headers: { 'Retry-After': String(limit.retryAfter) } }
    );
  }
  try {
    const views = await incrementViews(params.slug);
    return NextResponse.json({ views }, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return NextResponse.json({ error: 'Failed to record view' }, { status: 500 });
  }
}
