import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import ReadingProgressBar from '@/components/ReadingProgressBar';
import ArticleActions from '@/components/ArticleActions';
import TableOfContents from '@/components/TableOfContents';
import InteractiveContent from '@/components/InteractiveContent';
import ReactionsBar from '@/components/ReactionsBar';
import CommentsSection from '@/components/CommentsSection';
import { getPostBySlug, getAllPosts } from '@/lib/markdown';

interface BlogPostPageProps {
  params: {
    slug: string;
  };
}

export async function generateStaticParams() {
  const posts = await getAllPosts();
  return posts.map(post => ({ slug: post.slug }));
}

export async function generateMetadata({ params }: BlogPostPageProps): Promise<Metadata> {
  try {
    const post = await getPostBySlug(params.slug);
    return {
      title: post.title,
      description: post.summary,
    };
  } catch {
    return { title: 'Writing not found' };
  }
}

const getCategoryIcon = (category: string) => {
  switch (category.toLowerCase()) {
    case 'security': return 'nf-md-shield_lock_outline';
    case 'open source': return 'nf-md-source_branch';
    case 'computer science': return 'nf-md-chip';
    case 'ai': return 'nf-md-robot_outline';
    default: return 'nf-md-file_document_outline';
  }
};

export default async function BlogPostPage({ params }: BlogPostPageProps) {
  const { slug } = params;

  let post;
  try {
    post = await getPostBySlug(slug);
  } catch {
    notFound();
  }

  const allPosts = await getAllPosts();
  const index = allPosts.findIndex(p => p.slug === slug);
  const previousPost = index > 0 ? allPosts[index - 1] : null;
  const nextPost = index >= 0 && index < allPosts.length - 1 ? allPosts[index + 1] : null;

  const h2Toc = post.toc.filter(item => item.level === 2);
  // Long reports stay navigable: use h2s when there are enough of them,
  // otherwise include h3s for shorter pieces.
  const tocItems = h2Toc.length >= 3 ? h2Toc : post.toc.filter(item => item.level <= 3);
  const formattedDate = new Date(post.date).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  return (
    <>
      <ReadingProgressBar />

      <main className="site-wrap site-wrap--narrow article-shell" id="top">
        <article className="article">
          <header>
            <div className="article-topbar">
              <Link href="/" className="route-link">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M19 12H5" />
                  <path d="M12 19l-7-7 7-7" />
                </svg>
                All writings
              </Link>

              <div className="article-badges">
                {post.categories.map(cat => (
                  <span className="category-chip" key={cat}>
                    <span className={`nf ${getCategoryIcon(cat)}`} aria-hidden="true" />
                    {cat}
                  </span>
                ))}
              </div>
            </div>

            <h1 className="article-title fade-up">{post.title}</h1>

            {post.summary && (
              <p className="article-lead fade-up" style={{ ['--i' as string]: 1 }}>
                {post.summary}
              </p>
            )}

            <div className="byline fade-up" style={{ ['--i' as string]: 2 }}>
              <div className="byline-identity">
                <div className="byline-text">
                  <span className="byline-author">Benedict</span>
                  <span className="byline-meta">
                    <span>{formattedDate}</span>
                    <span className="sep" aria-hidden="true">/</span>
                    <span>{post.readingTime}</span>
                  </span>
                </div>
              </div>
              <ArticleActions />
            </div>

            {post.tags.length > 0 && (
              <div className="article-tag-row">
                <span className="eyebrow" style={{ fontSize: '0.58rem' }}>Filed under</span>
                {post.tags.map(tag => (
                  <span className="tag" key={tag}>{tag}</span>
                ))}
              </div>
            )}
          </header>

          <div className={`article-grid ${tocItems.length === 0 ? 'no-aside' : ''}`}>
            {tocItems.length > 0 && (
              <aside className="article-aside" aria-label="Contents">
                <TableOfContents toc={tocItems} />
              </aside>
            )}

            <div className="article-content">
              <InteractiveContent html={post.contentHtml} />

              <div className="article-footer">
                {/* Author card */}
                <section className="author-card" aria-label="About the author">
                  <div className="author-plate">
                    <img
                      src="/benedict.jpg"
                      alt="Portrait of Benedict Chacko Mathew"
                      className="author-photo"
                      width={1132}
                      height={1132}
                      loading="lazy"
                    />
                    <span className="author-signature" aria-hidden="true">Benedict</span>
                    <span className="plate-caption" aria-hidden="true">Fig. 02</span>
                  </div>
                  <div className="author-copy">
                    <h2>
                      Hey, I&apos;m Benedict<span className="accent">.</span>
                    </h2>
                    <p>
                      Security researcher and builder. I write about the bugs I find in other
                      people&apos;s software, the systems I design from scratch, and the craft
                      in between. These notes live here first.
                    </p>
                    <nav className="author-links" aria-label="More from Benedict">
                      <Link href="/">
                        More writings
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <path d="M7 17L17 7" />
                          <path d="M8 7h9v9" />
                        </svg>
                      </Link>
                      <a href="https://github.com/The-Peacemaker" target="_blank" rel="noopener noreferrer">
                        GitHub
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <path d="M7 17L17 7" />
                          <path d="M8 7h9v9" />
                        </svg>
                      </a>
                      <a href="/feed">
                        <span className="nf nf-md-rss" aria-hidden="true" />
                        Follow via RSS
                      </a>
                    </nav>
                  </div>
                </section>

                {/* Reactions */}
                <ReactionsBar slug={slug} />

                {/* Comments */}
                <CommentsSection slug={slug} />

                {/* Previous / next */}
                {(previousPost || nextPost) && (
                  <nav className="post-nav" aria-label="More writings">
                    {previousPost ? (
                      <Link href={`/blog/${previousPost.slug}`} className="post-nav-link">
                        <span className="post-nav-label">
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <path d="M19 12H5" />
                            <path d="M12 19l-7-7 7-7" />
                          </svg>
                          Previous writing
                        </span>
                        <span className="post-nav-title">{previousPost.title}</span>
                      </Link>
                    ) : (
                      <span className="post-nav-spacer" aria-hidden="true" />
                    )}
                    {nextPost ? (
                      <Link href={`/blog/${nextPost.slug}`} className="post-nav-link is-next">
                        <span className="post-nav-label">
                          Next writing
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <path d="M5 12h14" />
                            <path d="M12 5l7 7-7 7" />
                          </svg>
                        </span>
                        <span className="post-nav-title">{nextPost.title}</span>
                      </Link>
                    ) : (
                      <span className="post-nav-spacer" aria-hidden="true" />
                    )}
                  </nav>
                )}
              </div>
            </div>
          </div>
        </article>
      </main>
    </>
  );
}
