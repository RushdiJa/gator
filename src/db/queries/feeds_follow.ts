import { eq } from "drizzle-orm";
import { db } from "..";
import { feeds, users, feeds_follow, type Feed } from "../schema";
import { timestamp } from "drizzle-orm/gel-core";

export async function createFeedFollow(userId: string, feedId: string) {
    const result = await db.insert(feeds_follow).values({ userId: userId, feedId: feedId }).returning();
    return result;
}
// export async function getFeedsFollow(userName: string) : Promise<Feed[]> {

//     const [user] = await db.select().from(users).where(eq(users.name, userName)).limit(1).execute();
    
//     const feedsIds = await db.select().from(feeds_follow).where(eq(feeds_follow.userId, user.id)).execute();
//     const result = await Promise.all(
//         feedsIds.map(
//             async (feedFollow) => {
//                 return (await db.select().from(feeds).where(eq(feeds.id, feedFollow.feedId)).limit(1).execute())[0];
//             }
//         )
//     );

//     return result;
// }
export async function getFeedsFollow(userName: string): Promise<Feed[]> {
    return await db
        .select({
            id: feeds.id,
            createdAt: feeds.createdAt,
            updatedAt: feeds.updatedAt,
            name: feeds.name,
            url: feeds.url,
            userName: feeds.userName,
            lastFetchedAt: feeds.lastFetchedAt,
        })
        .from(feeds_follow)
        .innerJoin(users, eq(feeds_follow.userId, users.id))
        .innerJoin(feeds, eq(feeds_follow.feedId, feeds.id))
        .where(eq(users.name, userName))
        .execute();
}
export async function deleteFeedFollow(userId: string, feedId: string) {
    const [deletedResult] = await db.delete(feeds_follow).where(eq(feeds_follow.userId, userId) && eq(feeds_follow.feedId, feedId)).returning();
    return deletedResult;
}