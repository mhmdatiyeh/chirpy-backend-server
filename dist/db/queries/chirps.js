import { db } from "../index.js";
import { chirps } from "../schema.js";
import { asc } from "drizzle-orm";
import { eq } from "drizzle-orm";
export async function createChirp(chirp) {
    const [result] = await db.insert(chirps).values(chirp).returning();
    return result;
}
export async function getAllChirps() {
    return await db.select().from(chirps).orderBy(asc(chirps.createdAt));
}
export async function getChirpById(chirpId) {
    const [result] = await db.select().from(chirps).where(eq(chirps.id, chirpId));
    return result;
}
