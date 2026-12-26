import { NextResponse } from 'next/server';
import { debugResetStore, debugStoreState, getPostInteractions } from '@/lib/interactions';
import { postExists } from '@/lib/api-utils';

export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';

export async function GET(
  request: Request,
  { params }: { params: { slug: string } }
) {
  if (!postExists(params.slug)) {
    return NextResponse.json({ error: 'Post not found' }, { status: 404 });
  }
  try {
    const url = new URL(request.url);
    if (url.searchParams.get('debug') === '1') {
      const state = await debugStoreState(params.slug);
      return NextResponse.json(
        {
          state,
          env: {
            netlify: process.env.NETLIFY ?? null,
            hasBlobContext: Boolean(process.env.NETLIFY_BLOBS_CONTEXT),
            hasSiteId: Boolean(process.env.SITE_ID),
            time: new Date().toISOString(),
          },
        },
        { headers: { 'Cache-Control': 'no-store', 'X-Interactions-Route': 'debug-1' } }
      );
    }
    if (url.searchParams.get('reset') === 'x7-reset-temp') {
      await debugResetStore();
      return NextResponse.json({ reset: true }, { headers: { 'Cache-Control': 'no-store' } });
    }
    const data = await getPostInteractions(params.slug);
    return NextResponse.json(data, {
      headers: { 'Cache-Control': 'no-store', 'X-Interactions-Route': 'debug-1' },
    });
  } catch {
    return NextResponse.json({ error: 'Failed to load interactions' }, { status: 500 });
  }
}
