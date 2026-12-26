import { NextResponse } from 'next/server';
import { adjustReaction, isValidReactionType } from '@/lib/interactions';
import { clientKey, postExists, rateLimit } from '@/lib/api-utils';

export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';

export async function POST(
  request: Request,
  { params }: { params: { slug: string } }
) {
  if (!postExists(params.slug)) {
    return NextResponse.json({ error: 'Post not found' }, { status: 404 });
  }

  const limit = rateLimit(`reaction:${clientKey(request)}:${params.slug}`, 90, 60_000);
  if (!limit.ok) {
    return NextResponse.json(
      { error: 'Too many reactions — slow down.' },
      { status: 429, headers: { 'Retry-After': String(limit.retryAfter) } }
    );
  }

  let payload: { type?: unknown; action?: unknown };
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  if (!isValidReactionType(payload.type)) {
    return NextResponse.json({ error: 'Unknown reaction type' }, { status: 400 });
  }
  if (payload.action !== 'add' && payload.action !== 'remove') {
    return NextResponse.json({ error: 'Action must be add or remove' }, { status: 400 });
  }

  try {
    const reactions = await adjustReaction(params.slug, payload.type, payload.action);
    return NextResponse.json({ reactions }, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return NextResponse.json({ error: 'Failed to save reaction' }, { status: 500 });
  }
}
