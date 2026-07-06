import { eq, sql } from "drizzle-orm";
import { db } from "..";
import { fetchFeed } from "../../config";
import { feeds, feeds_follow, users, type Feed, type User } from "../schema";
import { createFeedFollow } from "./feeds_follow";
import { createPost } from "./posts";
export function printFeed(feed: Feed, user: User) {
  console.log("Feed created:");
  console.log(`- id: ${feed.id}`);
  console.log(`- name: ${feed.name}`);
  console.log(`- url: ${feed.url}`);
  console.log(`- userName: ${feed.userName}`);
  console.log(`- user id: ${user.id}`);
  console.log(`- user name: ${user.name}`);
}

export async function getFeed(url: string) {
  const [result] = await db.select().from(feeds).where(eq(feeds.url, url)).limit(1).execute();
  return result;
}

export async function createFeed(name: string, url: string, userName: string) {
  if(await getFeed(url)) {
    throw new Error(`Feed with url ${url} already exists`);
  }
  const [result] = await db.insert(feeds).values({ name: name, url: url, userName: userName }).returning();
  return result;
}

export async function followFeed(url: string, userName: string) {
  const feed = await getFeed(url);
  if (!feed) {
    throw new Error(`Feed with url ${url} does not exist`);
  }

  const [user] = await db.select().from(users).where(eq(users.name, userName)).limit(1).execute();
  if (!user) {
    throw new Error(`User with name ${userName} does not exist`);
  }

  const [result] = await createFeedFollow(user.id, feed.id);

  return { feed, user, follow: result };
}

export async function getFeeds() {
  const result = await db.select().from(feeds).execute();
  return result;
}

export async function markFeedFetched(feedId: string) {
  const now = new Date();

  const [result] = await db
    .update(feeds)
    .set({
      lastFetchedAt: now,
      updatedAt: now,
    })
    .where(eq(feeds.id, feedId))
    .returning();

  return result;
}

export async function getNextFeedToFetch() {
  const [result] = await db
    .select()
    .from(feeds)
    .orderBy(sql`${feeds.lastFetchedAt} IS NULL DESC, ${feeds.lastFetchedAt} ASC`)
    .limit(1)
    .execute();

  return result;
}

export async function scrapeFeeds() {
  const nextFeed = await getNextFeedToFetch();

  if (!nextFeed) {
    return;
  }

  const parsedFeed = await fetchFeed(nextFeed.url);

  await markFeedFetched(nextFeed.id);

  for (const item of parsedFeed.items) {
    let publishedAt: Date | null = null;

    if (typeof item.pubDate === "string" && item.pubDate.trim() !== "") {
      const parsedDate = new Date(item.pubDate);
      if (!Number.isNaN(parsedDate.getTime())) {
        publishedAt = parsedDate;
      }
    }

    await createPost({
      title: item.title,
      url: item.link,
      description: item.description,
      publishedAt,
      feedId: nextFeed.id,
    });
  }
}
