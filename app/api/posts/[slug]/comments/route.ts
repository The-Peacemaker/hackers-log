import { NextResponse } from 'next/server';
import { addComment, getPostInteractions, sanitizeCommentBody } from '@/lib/interactions';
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
    const { comments } = await getPostInteractions(params.slug);
    return NextResponse.json({ comments }, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return NextResponse.json({ error: 'Failed to load comments' }, { status: 500 });
  }
}

export async function POST(
  request: Request,
  { params }: { params: { slug: string } }
) {
  if (!postExists(params.slug)) {
    return NextResponse.json({ error: 'Post not found' }, { status: 404 });
  }

  const limit = rateLimit(`comment:${clientKey(request)}`, 6, 10 * 60_000);
  if (!limit.ok) {
    return NextResponse.json(
      { error: `You're commenting quickly — try again in ${limit.retryAfter}s.` },
      { status: 429, headers: { 'Retry-After': String(limit.retryAfter) } }
    );
  }

  let payload: { name?: unknown; body?: unknown; parentId?: unknown };
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const body = sanitizeCommentBody(payload.body);
  if (!body) {
    return NextResponse.json({ error: 'Comment cannot be empty.' }, { status: 400 });
  }

  try {
    const comment = await addComment(params.slug, payload);
    const { comments } = await getPostInteractions(params.slug);
    return NextResponse.json({ comment, comments }, { status: 201, headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    if (error instanceof Error && error.message === 'COMMENT_EMPTY') {
      return NextResponse.json({ error: 'Comment cannot be empty.' }, { status: 400 });
    }
    return NextResponse.json({ error: 'Failed to post comment' }, { status: 500 });
  }
}
