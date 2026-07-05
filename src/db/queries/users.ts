import { eq } from "drizzle-orm";
import { db } from "..";
import { users } from "../schema";

export async function createUser(name: string) {
  if(await getUser(name)) {
    throw new Error(`User with name ${name} already exists`);
  }
  const [result] = await db.insert(users).values({ name: name }).returning();
  return result;
}

export async function getUser(name: string) {
  const [result] = await db.select().from(users).where(eq(users.name, name)).limit(1).execute();
  return result;
}
export async function getUsers() {
  const result = await db.select().from(users).execute();
  return result;
}

export async function deleteAllUsers() {
  const results = await db.delete(users).execute();
  return results;
}