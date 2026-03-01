import { db } from "../index.js";
import { NewUser, users } from "../schema.js";
import { eq } from "drizzle-orm";

// إنشاء مستخدم جديد
export async function createUser(user: { email: string; hashedPassword: string }) {
  const [result] = await db.insert(users).values(user).returning();
  return result;
}

// حذف كل المستخدمين
export async function deleteAllUsers() {
  await db.delete(users);
}

// البحث عن مستخدم بالـ email
export async function getUserByEmail(email: string) {
  const [result] = await db.select().from(users).where(eq(users.email, email));
  return result;
}


//
export async function upgradeUserToChirpyRed(userId: string) {
  return await db.update(users)
    .set({ isChirpyRed: true, updatedAt: new Date() })
    .where(eq(users.id, userId))
    .returning();
}