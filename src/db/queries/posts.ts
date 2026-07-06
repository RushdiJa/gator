import { desc, eq, sql } from "drizzle-orm";
import { db } from "..";
import { feeds, posts, users, feeds_follow } from "../schema";

export async function createPost(input: {
  title: string;
  url: string;
  description: string | null;
  publishedAt: Date | null;
  feedId: string;
}) {
  const [result] = await db
    .insert(posts)
    .values({
      title: input.title,
      url: input.url,
      description: input.description,
      publishedAt: input.publishedAt,
      feedId: input.feedId,
    })
    .returning();

  return result;
}

export async function getPostsForUser(userName: string, limit = 2) {
  return await db
    .select({
      id: posts.id,
      title: posts.title,
      url: posts.url,
      description: posts.description,
      publishedAt: posts.publishedAt,
      createdAt: posts.createdAt,
      updatedAt: posts.updatedAt,
      feedId: posts.feedId,
      feedName: feeds.name,
    })
    .from(posts)
    .innerJoin(feeds, eq(posts.feedId, feeds.id))
    .innerJoin(feeds_follow, eq(feeds.id, feeds_follow.feedId))
    .innerJoin(users, eq(feeds_follow.userId, users.id))
    .where(eq(users.name, userName))
    .orderBy(desc(posts.publishedAt), desc(posts.createdAt))
    .limit(limit)
    .execute();
}
