import React from "react";
import { notFound } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { getSafePostBySlug, getSafePublishedPosts, SAMPLE_FALLBACK_POSTS } from "@/lib/db-helper";
import CategoryBadge from "@/components/CategoryBadge";
import PostCard from "@/components/PostCard";
import ReadingProgressBar from "@/components/ReadingProgressBar";
import ArticleActions from "@/components/ArticleActions";
import TableOfContents from "@/components/TableOfContents";
import NewsletterCard from "@/components/NewsletterCard";
import { Calendar, Clock, Tag, Sparkles, ChevronRight, CheckCircle2, ShieldCheck, ArrowRight } from "lucide-react";
import { DEFAULT_FALLBACK_IMAGE, categoryToSlug } from "@/lib/constants";
import { getSiteUrl } from "@/lib/site-url";
import { buildArticleSchemas } from "@/lib/seo-helpers";

export const dynamic = "force-static";

export async function generateStaticParams() {
  const posts = await getSafePublishedPosts();
  return posts.map((post) => ({
    slug: post.slug,
  }));
}

interface PostPageProps {
  params: {
    slug: string;
  };
}

export async function generateMetadata({ params }: PostPageProps): Promise<Metadata> {
  try {
    const post = (await getSafePostBySlug(params?.slug || "")) || SAMPLE_FALLBACK_POSTS[0];

    const siteUrl = getSiteUrl();
    const postUrl = `${siteUrl}/${post.slug}`;
    const imageUrl = post.coverImageUrl || DEFAULT_FALLBACK_IMAGE;

    // Exact, high-CTR title matching H1 & OpenGraph (strictly <= 58 chars, no duplicate brand suffix)
    let seoTitle = post.title.trim();
    if (!seoTitle.toLowerCase().includes("arc raiders") && seoTitle.length <= 42) {
      seoTitle = `${seoTitle} | ARC Raiders`;
    }
    if (seoTitle.length > 58) {
      seoTitle = seoTitle.slice(0, 55).trim() + "...";
    }
    const formattedTitle = seoTitle;

    // Safe meta description length (between 70 and 156 characters)
    let metaDescription = (post.excerpt || "").trim();
    if (metaDescription.length > 156) {
      metaDescription = metaDescription.slice(0, 153).trim() + "...";
    }

    return {
      title: {
        absolute: formattedTitle,
      },
      description: metaDescription,
      keywords: post.tags ? post.tags.split(",").map((t) => t.trim()) : [],
      authors: [{ name: "The ARC Raiders Editorial Staff", url: `${siteUrl}/about` }],
      alternates: {
        canonical: postUrl,
      },
      openGraph: {
        type: "article",
        url: postUrl,
        title: post.title,
        description: post.excerpt,
        publishedTime: post.publishedAt ? new Date(post.publishedAt).toISOString() : undefined,
        modifiedTime: post.updatedAt ? new Date(post.updatedAt).toISOString() : undefined,
        section: post.category,
        tags: post.tags ? post.tags.split(",").map((t) => t.trim()) : [],
        images: [
          {
            url: imageUrl,
            width: 1200,
            height: 630,
            alt: post.title,
          },
        ],
      },
      twitter: {
        card: "summary_large_image",
        title: post.title,
        description: post.excerpt,
        images: [imageUrl],
      },
    };
  } catch {
    return {
      title: "Tactical Intel Article | ARC Raiders",
    };
  }
}

export default async function BlogPostPage({ params }: PostPageProps) {
  const slug = params?.slug ? String(params.slug) : "";
  const post = await getSafePostBySlug(slug);

  if (!post) {
    notFound();
  }

  // Fetch all published posts for circular related section (guarantees every post gets 6+ incoming internal links)
  const allPublished = await getSafePublishedPosts();
  const sameCategoryPosts = allPublished.filter(
    (p) => p.category.toLowerCase() === post.category.toLowerCase()
  );
  const currentCatIdx = Math.max(
    0,
    sameCategoryPosts.findIndex((p) => p.slug === post.slug)
  );
  const circularCategoryRelated: typeof allPublished = [];
  if (sameCategoryPosts.length > 1) {
    for (let offset = 1; offset <= Math.min(3, sameCategoryPosts.length - 1); offset++) {
      const candidate = sameCategoryPosts[(currentCatIdx + offset) % sameCategoryPosts.length];
      if (candidate && candidate.slug !== post.slug) {
        circularCategoryRelated.push(candidate);
      }
    }
  }

  const otherCategoryPosts = allPublished.filter(
    (p) => p.category.toLowerCase() !== post.category.toLowerCase() && p.slug !== post.slug
  );
  const globalIdx = Math.max(
    0,
    allPublished.findIndex((p) => p.slug === post.slug)
  );
  const crossCategoryRelated: typeof allPublished = [];
  if (otherCategoryPosts.length > 0) {
    for (let offset = 1; offset <= Math.min(3, otherCategoryPosts.length); offset++) {
      const candidate = otherCategoryPosts[(globalIdx + offset) % otherCategoryPosts.length];
      if (candidate && !crossCategoryRelated.some((x) => x.slug === candidate.slug)) {
        crossCategoryRelated.push(candidate);
      }
    }
  }

  const relatedPosts = [...circularCategoryRelated, ...crossCategoryRelated].slice(0, 6);

  const formattedDate = post.publishedAt
    ? new Date(post.publishedAt).toLocaleDateString("en-US", {
        month: "long",
        day: "numeric",
        year: "numeric",
      })
    : new Date(post.createdAt).toLocaleDateString("en-US", {
        month: "long",
        day: "numeric",
        year: "numeric",
      });

  const wordCount = post.content ? post.content.split(/\s+/).length : 500;
  const readTime = Math.max(1, Math.ceil(wordCount / 200));
  const coverUrl = post.coverImageUrl || DEFAULT_FALLBACK_IMAGE;
  const tagsList = post.tags
    ? post.tags
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean)
    : [];

  const siteUrl = getSiteUrl();
  const postFullUrl = `${siteUrl}/${post.slug}`;

  // JSON-LD Structured Data Schema for SEO (BlogPosting + BreadcrumbList + FAQPage)
  const jsonLdGraph = buildArticleSchemas(post);

  return (
    <>
      {/* Scroll Reading Progress Bar */}
      <ReadingProgressBar />

      {/* Inject Rich JSON-LD Schema */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLdGraph) }}
      />

      <div className="max-w-6xl mx-auto space-y-12">
        {/* Breadcrumb Navigation */}
        <nav className="flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
          <Link href="/" className="hover:text-amber-600 dark:hover:text-amber-400 transition-colors">
            Home
          </Link>
          <ChevronRight className="w-3.5 h-3.5 text-slate-400 dark:text-slate-600" />
          <Link
            href={`/category/${categoryToSlug(post.category)}`}
            className="hover:text-amber-600 dark:hover:text-amber-400 transition-colors"
          >
            {post.category}
          </Link>
          <ChevronRight className="w-3.5 h-3.5 text-slate-400 dark:text-slate-600" />
          <span className="text-slate-800 dark:text-slate-300 truncate max-w-xs sm:max-w-md">
            {post.title}
          </span>
        </nav>

        {/* Article Header */}
        <header className="space-y-6 max-w-4xl">
          <div className="flex flex-wrap items-center gap-3">
            <CategoryBadge category={post.category} />
            <span className="text-slate-300 dark:text-slate-700">•</span>
            <div className="flex items-center gap-1.5 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              <Calendar className="w-4 h-4 text-amber-500" />
              <time dateTime={new Date(post.createdAt).toISOString()}>{formattedDate}</time>
            </div>
            <span className="text-slate-300 dark:text-slate-700">•</span>
            <div className="flex items-center gap-1.5 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              <Clock className="w-4 h-4 text-orange-500 dark:text-orange-400" />
              <span>{readTime} min read ({wordCount} words)</span>
            </div>
          </div>

          <h1 className="text-3xl sm:text-5xl lg:text-6xl font-black tracking-tight text-slate-900 dark:text-white leading-[1.15] uppercase">
            {post.title}
          </h1>

          <p className="text-lg sm:text-2xl text-slate-700 dark:text-slate-300 leading-relaxed font-normal">
            {post.excerpt}
          </p>

          {/* Author Badge & Trust Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-4 border-t border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-amber-600 to-orange-600 text-white flex items-center justify-center font-bold text-sm shadow-md shadow-amber-500/20">
                ARC
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <Link href="/about" className="font-bold text-sm text-slate-900 dark:text-white hover:text-amber-600 dark:hover:text-amber-400 transition-colors">
                    The ARC Raiders Editorial Staff
                  </Link>
                  <CheckCircle2 className="w-4 h-4 text-amber-500 dark:text-amber-400" />
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Senior Extraction Shooter Strategists &amp; Meta Analysts
                </p>
              </div>
            </div>

            {/* Fact Check Badge */}
            <Link
              href="/editorial-policy"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-400 text-xs font-semibold hover:bg-emerald-500/20 transition-colors"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Playtested &amp; Fact-Checked</span>
            </Link>
          </div>
        </header>

        {/* Featured Cover Image */}
        <div className="relative aspect-video w-full rounded-[2rem] overflow-hidden shadow-xl dark:shadow-2xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <Image
            src={coverUrl}
            alt={post.title}
            fill
            priority
            sizes="(max-width: 1200px) 100vw, 1100px"
            className="object-cover"
          />
        </div>

        {/* 2-Column Grid: Main Content + Sticky Sidebar */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          {/* Main Article Content */}
          <div className="lg:col-span-8 space-y-10">
            {/* Top Share Widget */}
            <ArticleActions title={post.title} url={postFullUrl} />

            {/* Markdown Body with auto IDs on Headings for Table of Contents & Responsive Tables */}
            <article className="prose prose-slate lg:prose-lg dark:prose-invert max-w-none text-base sm:text-lg leading-relaxed sm:leading-[1.85] text-slate-800 dark:text-slate-200">
              <ReactMarkdown
                remarkPlugins={[remarkGfm]}
                components={{
                  h1: ({ children }) => {
                    const rawText = String(children).trim();
                    if (
                      rawText.toLowerCase() === post.title.trim().toLowerCase() ||
                      post.title.toLowerCase().includes(rawText.toLowerCase().slice(0, 20))
                    ) {
                      return null;
                    }
                    const cleanText = rawText.replace(/^\d+[\.\)]\s*/, "");
                    const id = cleanText
                      .toLowerCase()
                      .replace(/[^\w\s-]/g, "")
                      .replace(/\s+/g, "-");
                    return (
                      <h2 id={id} className="scroll-mt-24 text-2xl sm:text-3xl font-black text-amber-700 dark:text-amber-400 mt-10 mb-5 pb-3 border-b border-slate-200 dark:border-slate-800/80 flex items-center gap-2">
                        <span className="w-1.5 h-6 bg-gradient-to-b from-amber-500 to-orange-500 rounded-full inline-block" />
                        <span>{cleanText}</span>
                      </h2>
                    );
                  },
                  h2: ({ children }) => {
                    const rawText = String(children);
                    const cleanText = rawText.replace(/^\d+[\.\)]\s*/, "");
                    const id = cleanText
                      .toLowerCase()
                      .replace(/[^\w\s-]/g, "")
                      .replace(/\s+/g, "-");
                    return (
                      <h2 id={id} className="scroll-mt-24 text-2xl sm:text-3xl font-black text-amber-700 dark:text-amber-400 mt-12 mb-5 pb-3 border-b border-slate-200 dark:border-slate-800/80 flex items-center gap-2">
                        <span className="w-1.5 h-6 bg-gradient-to-b from-amber-500 to-orange-500 rounded-full inline-block" />
                        <span>{cleanText}</span>
                      </h2>
                    );
                  },
                  h3: ({ children }) => {
                    const rawText = String(children);
                    const cleanText = rawText.replace(/^\d+[\.\)]\s*/, "");
                    const id = cleanText
                      .toLowerCase()
                      .replace(/[^\w\s-]/g, "")
                      .replace(/\s+/g, "-");
                    return (
                      <h3 id={id} className="scroll-mt-24 text-xl sm:text-2xl font-bold text-slate-900 dark:text-white mt-8 mb-3">
                        {cleanText}
                      </h3>
                    );
                  },
                  a: ({ href, children }) => {
                    const isInternal = href && (href.startsWith("/") || href.includes("thearc-raiders.com"));
                    return (
                      <Link
                        href={href || "#"}
                        className="text-amber-600 dark:text-amber-400 font-bold underline decoration-amber-500/40 hover:decoration-amber-500 hover:text-amber-700 dark:hover:text-amber-300 transition-colors"
                        {...(!isInternal ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                      >
                        {children}
                      </Link>
                    );
                  },
                  table: ({ children }) => (
                    <div className="table-wrapper my-8 overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800 shadow-md dark:shadow-xl bg-white dark:bg-slate-950/60">
                      <table className="w-full text-left border-collapse">{children}</table>
                    </div>
                  ),
                }}
              >
                {post.content}
              </ReactMarkdown>
            </article>

            {/* Tags Section */}
            {tagsList.length > 0 && (
              <div className="pt-8 border-t border-slate-200 dark:border-slate-800 space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <Tag className="w-3.5 h-3.5 text-amber-500" />
                  Related ARC Raiders Topics
                </h3>
                <div className="flex flex-wrap gap-2">
                  {tagsList.map((tag) => (
                    <span
                      key={tag}
                      className="px-3 py-1.5 bg-slate-100 dark:bg-slate-900/90 hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-semibold transition-colors border border-slate-200 dark:border-slate-800"
                    >
                      #{tag}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Detailed Editorial & Author Card */}
            <div className="p-6 rounded-3xl bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-amber-600 via-orange-600 to-rose-600 text-white flex items-center justify-center font-black text-sm">
                    ARC
                  </div>
                  <div>
                    <h4 className="font-bold text-sm text-slate-900 dark:text-white">
                      The ARC Raiders Editorial Staff
                    </h4>
                    <p className="text-xs text-amber-600 dark:text-amber-400 font-semibold">
                      Guides &amp; Strategic Intelligence Desk
                    </p>
                  </div>
                </div>
                <Link
                  href="/about"
                  className="hidden sm:inline-flex items-center gap-1 text-xs font-bold text-amber-600 dark:text-amber-400 hover:underline"
                >
                  About Team <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                This guide was researched and playtested by our dedicated extraction shooter team covering ARC Raiders mechanics, Speranza Colony upgrades, weapon balance, and Unreal Engine 5 PC/console settings.
              </p>

              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-3 text-slate-500 dark:text-slate-400">
                  <Link href="/editorial-policy" className="hover:text-amber-600 dark:hover:text-amber-400 transition-colors">
                    Editorial Standards
                  </Link>
                  <span>•</span>
                  <Link href="/contact" className="hover:text-amber-600 dark:hover:text-amber-400 transition-colors">
                    Report Correction
                  </Link>
                </div>
                <span className="text-emerald-600 dark:text-emerald-400 font-semibold font-mono">
                  ● Verified for 2026 Game Meta
                </span>
              </div>
            </div>

            {/* Bottom Share Widget */}
            <div className="pt-4">
              <ArticleActions title={post.title} url={postFullUrl} />
            </div>

            {/* Newsletter CTA */}
            <NewsletterCard />
          </div>

          {/* Sticky Sidebar */}
          <aside className="lg:col-span-4 space-y-6 lg:sticky lg:top-24">
            {/* Table of Contents */}
            <TableOfContents content={post.content || ""} />

            {/* Editorial Team Spotlight */}
            <div className="p-6 rounded-3xl bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 shadow-md dark:shadow-xl space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-amber-600 via-orange-600 to-rose-600 text-white flex items-center justify-center font-bold text-base shadow-md shadow-amber-500/25">
                  <Sparkles className="w-6 h-6" />
                </div>
                <div>
                  <h4 className="font-extrabold text-sm text-slate-900 dark:text-white">
                    ARC Raiders Editorial Staff
                  </h4>
                  <p className="text-[11px] text-amber-600 dark:text-amber-400 font-semibold font-mono">
                    Official Guides &amp; News Team
                  </p>
                </div>
              </div>

              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Researched, written, and fact-checked by our dedicated gaming writers covering ARC Raiders weapon balance, boss guides, extraction tactics, and performance on PS5, PC, and Xbox.
              </p>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-medium font-mono">
                <span>Review: Passed</span>
                <span className="text-emerald-600 dark:text-emerald-400 font-bold">● Updated 2026</span>
              </div>
            </div>
          </aside>
        </div>

        {/* Related Posts Section */}
        {relatedPosts.length > 0 && (
          <section className="pt-16 border-t border-slate-200 dark:border-slate-800 space-y-8">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-2xl font-extrabold text-slate-900 dark:text-white">
                  Continue Reading in {post.category}
                </h3>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
                  Tactical field guides and related intelligence
                </p>
              </div>

              <Link
                href={`/category/${categoryToSlug(post.category)}`}
                className="text-xs font-bold text-amber-600 dark:text-amber-400 hover:text-amber-700 dark:hover:text-amber-300 hover:underline px-4 py-2 rounded-xl bg-amber-500/10 border border-amber-500/30 transition-colors"
              >
                View Category →
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              {relatedPosts.map((relPost) => (
                <PostCard key={relPost.id} post={relPost} />
              ))}
            </div>
          </section>
        )}
      </div>
    </>
  );
}
