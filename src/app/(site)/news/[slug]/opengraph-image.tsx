import fs from "node:fs";
import path from "node:path";
import { ogCard, ogPhoto, OG_SIZE, OG_TYPE } from "@/app/_og/card";
import { posts } from "@/content/posts";
import { ogCards } from "@/content/site";

export const size = OG_SIZE;
export const contentType = OG_TYPE;

/** The one image each article has. Its id is the last part of the card's address. */
const CARD = "card";

/**
 * One card per article, so a shared link carries the headline it belongs to.
 *
 * Every card is drawn when the site is built, and nothing else is ever drawn.
 * Because generateImageMetadata gives each image an id, the card's address has
 * two parts that vary, the article and the id, and the list below has to name
 * both. It used to name only the article: no card was built, each was drawn
 * on request instead, and on Vercel that failed with a server error, because
 * the function that draws them does not carry the fonts, the mark or the
 * articles' photographs (a card is drawn from files in the repo). So every
 * article's link preview was broken, and Google reported the cards as server
 * errors. Locally the files are always there, so nothing showed it.
 *
 * dynamicParams = false makes an address that is not on the list a 404 rather
 * than an attempt to draw it.
 */
export const dynamicParams = false;
export function generateStaticParams() {
  return posts.map((p) => ({ slug: p.slug, __metadata_id__: CARD }));
}

export async function generateImageMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const post = posts.find((p) => p.slug === slug);
  return [{ id: CARD, size: OG_SIZE, contentType: OG_TYPE, alt: post?.title ?? ogCards.news.title }];
}

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const post = posts.find((p) => p.slug === slug);
  if (post?.image) {
    const file = path.join(process.cwd(), "public", post.image.src);
    const mime = post.image.src.endsWith(".png") ? "image/png" : post.image.src.endsWith(".webp") ? "image/webp" : "image/jpeg";
    return ogPhoto(`data:${mime};base64,${fs.readFileSync(file).toString("base64")}`);
  }
  return ogCard(ogCards.article.eyebrow, post?.title ?? ogCards.news.title);
}
