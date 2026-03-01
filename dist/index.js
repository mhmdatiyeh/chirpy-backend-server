import express from "express";
import { config } from "./config.js";
import postgres from "postgres";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import { drizzle } from "drizzle-orm/postgres-js";
import { createChirp, getAllChirps, getChirpById } from "./db/queries/chirps.js";
import { hashPassword, checkPasswordHash, makeJWT, getBearerToken, validateJWT, makeRefreshToken } from "./auth.js";
import { createUser, deleteAllUsers, getUserByEmail } from "./db/queries/users.js";
import { refreshTokens } from "./db/schema.js";
import { getRefreshToken, revokeRefreshToken } from "./db/queries/refreshTokens.js";
import { db } from "./db/index.js";
import { users } from "./db/schema.js";
import { eq } from "drizzle-orm";
import { BadRequestError, UnauthorizedError, ForbiddenError, NotFoundError } from "./errors.js";
import { chirps } from "./db/schema.js";
import { upgradeUserToChirpyRed } from "./db/queries/users.js";
import { getAPIKey } from "./auth.js";
// تشغيل المهاجرات تلقائيًا عند بدء السيرفر
async function runMigrations() {
    const migrationClient = postgres(config.db.url, { max: 1 });
    await migrate(drizzle(migrationClient), config.db.migrationConfig);
    await migrationClient.end();
}
await runMigrations();
const app = express();
app.use(express.json());
const PORT = 8080;
// Middleware
function middlewareMetricsInc(req, res, next) {
    config.api.fileserverHits++;
    next();
}
function middlewareLogResponses(req, res, next) {
    res.on("finish", () => {
        if (res.statusCode !== 200) {
            console.log(`[NON-OK] ${req.method} ${req.url} - Status: ${res.statusCode}`);
        }
    });
    next();
}
app.use(middlewareLogResponses);
// Health & Admin endpoints
app.get("/api/healthz", (req, res) => res.send("OK"));
app.get("/admin/metrics", (req, res) => res.send(`<html><body><h1>Welcome, Chirpy Admin</h1><p>Chirpy has been visited ${config.api.fileserverHits} times!</p></body></html>`));
app.post("/admin/reset", async (req, res, next) => {
    try {
        if (config.api.platform !== "dev")
            return res.status(403).json({ error: "Forbidden" });
        config.api.fileserverHits = 0;
        await deleteAllUsers();
        res.status(200).json({ message: "All users deleted and hits reset to 0" });
    }
    catch (err) {
        next(err);
    }
});
app.use("/app", middlewareMetricsInc, express.static("./src/app"));
// Create user
app.post("/api/users", async (req, res, next) => {
    try {
        const { email, password } = req.body;
        if (!email || typeof email !== "string")
            throw new BadRequestError("Invalid email");
        if (!password || typeof password !== "string")
            throw new BadRequestError("Invalid password");
        const hashed = await hashPassword(password);
        const user = await createUser({ email, hashedPassword: hashed });
        if (!user)
            return res.status(409).json({ error: "User already exists" });
        const { hashedPassword, ...userResponse } = user;
        res.status(201).json(userResponse); // يحتوي على isChirpyRed
    }
    catch (err) {
        next(err);
    }
});
// Login endpoint
app.post("/api/login", async (req, res, next) => {
    try {
        const { email, password } = req.body;
        const user = await getUserByEmail(email);
        if (!user || !(await checkPasswordHash(password, user.hashedPassword))) {
            return res.status(401).json({ error: "incorrect email or password" });
        }
        const token = makeJWT(user.id, 3600, config.jwt.secret); // Access Token (1h)
        const refreshToken = makeRefreshToken();
        await db.insert(refreshTokens).values({
            token: refreshToken,
            userId: user.id,
            expiresAt: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000), // 60 days
            revokedAt: null,
        });
        const { hashedPassword, ...userResponse } = user;
        res.status(200).json({ ...userResponse, token, refreshToken }); // يحتوي على isChirpyRed
    }
    catch (err) {
        next(err);
    }
});
// app autherization
app.put("/api/users", async (req, res, next) => {
    try {
        const tokenString = getBearerToken(req);
        let userId;
        try {
            userId = validateJWT(tokenString, config.jwt.secret);
        }
        catch {
            throw new UnauthorizedError("Invalid or missing token");
        }
        const { email, password } = req.body;
        if (!email || typeof email !== "string")
            throw new BadRequestError("Invalid email");
        if (!password || typeof password !== "string")
            throw new BadRequestError("Invalid password");
        const hashed = await hashPassword(password);
        const updatedUser = await db.update(users)
            .set({ email, hashedPassword: hashed, updatedAt: new Date() })
            .where(eq(users.id, userId))
            .returning();
        if (!updatedUser.length) {
            throw new NotFoundError("User not found");
        }
        const { hashedPassword, ...userResponse } = updatedUser[0];
        res.status(200).json(userResponse); // يحتوي على isChirpyRed
    }
    catch (err) {
        next(err);
    }
});
// Refresh endpoint
app.post("/api/refresh", async (req, res, next) => {
    try {
        const refreshToken = getBearerToken(req);
        const record = await getRefreshToken(refreshToken);
        if (!record || record.revokedAt || record.expiresAt < new Date()) {
            return res.status(401).json({ error: "invalid refresh token" });
        }
        const token = makeJWT(record.userId, 3600, config.jwt.secret);
        res.status(200).json({ token });
    }
    catch (err) {
        next(err);
    }
});
// Revoke endpoint
app.post("/api/revoke", async (req, res, next) => {
    try {
        const refreshToken = getBearerToken(req);
        await revokeRefreshToken(refreshToken);
        res.status(204).send();
    }
    catch (err) {
        next(err);
    }
});
// Chirps endpoints
app.post("/api/chirps", async (req, res, next) => {
    try {
        const tokenString = getBearerToken(req);
        let userId;
        try {
            userId = validateJWT(tokenString, config.jwt.secret);
        }
        catch {
            throw new UnauthorizedError("Invalid or expired token");
        }
        const { body } = req.body;
        if (!body || typeof body !== "string") {
            throw new BadRequestError("Invalid chirp body");
        }
        if (body.length > 140) {
            throw new BadRequestError("Chirp is too long. Max length is 140");
        }
        const chirp = await createChirp({ body, userId });
        res.status(201).json(chirp);
    }
    catch (err) {
        next(err);
    }
});
app.get("/api/chirps", async (req, res, next) => {
    try {
        let authorId = "";
        const authorIdQuery = req.query.authorId;
        if (typeof authorIdQuery === "string") {
            authorId = authorIdQuery;
        }
        let chirpsList;
        if (authorId) {
            // فلترة على مستوى قاعدة البيانات
            chirpsList = await db.select().from(chirps).where(eq(chirps.userId, authorId));
        }
        else {
            // إذا ما في authorId → رجّع كل الـ chirps
            chirpsList = await getAllChirps();
        }
        // الترتيب حسب باراميتر sort
        const sortQuery = req.query.sort;
        let sortOrder = "asc"; // القيمة الافتراضية
        if (sortQuery === "desc") {
            sortOrder = "desc";
        }
        chirpsList.sort((a, b) => {
            if (sortOrder === "asc") {
                return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
            }
            else {
                return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
            }
        });
        res.status(200).json(chirpsList);
    }
    catch (err) {
        next(err);
    }
});
app.get("/api/chirps/:chirpId", async (req, res, next) => {
    try {
        const { chirpId } = req.params;
        if (Array.isArray(chirpId))
            return res.status(400).json({ error: "Invalid chirpId" });
        const chirp = await getChirpById(chirpId);
        if (!chirp)
            return res.status(404).json({ error: "Chirp not found" });
        res.status(200).json(chirp);
    }
    catch (err) {
        next(err);
    }
});
// delete endpoint
app.delete("/api/chirps/:chirpId", async (req, res, next) => {
    try {
        // استخراج التوكن والتحقق منه
        const tokenString = getBearerToken(req);
        const userId = validateJWT(tokenString, config.jwt.secret);
        const { chirpId } = req.params;
        if (!chirpId || typeof chirpId !== "string") {
            throw new BadRequestError("Invalid chirpId");
        }
        // جلب الـ chirp من قاعدة البيانات
        const chirp = await db.select().from(chirps).where(eq(chirps.id, chirpId)).limit(1);
        if (!chirp.length) {
            throw new NotFoundError("Chirp not found");
        }
        // تحقق إن المستخدم هو صاحب الـ chirp
        if (chirp[0].userId !== userId) {
            throw new ForbiddenError("You are not allowed to delete this chirp");
        }
        // حذف الـ chirp
        await db.delete(chirps).where(eq(chirps.id, chirpId));
        res.status(204).send();
    }
    catch (err) {
        next(err);
    }
});
app.post("/api/polka/webhooks", async (req, res, next) => {
    try {
        // تحقق من الـ API Key
        const apiKey = getAPIKey(req);
        if (apiKey !== config.api.polkaKey) {
            return res.status(401).json({ error: "Invalid API key" });
        }
        const { event, data } = req.body;
        // نتجاهل أي حدث غير user.upgraded
        if (event !== "user.upgraded") {
            return res.status(204).send();
        }
        const { userId } = data;
        const updatedUser = await upgradeUserToChirpyRed(userId);
        if (!updatedUser.length) {
            return res.status(404).json({ error: "User not found" });
        }
        // نجاح بدون محتوى
        res.status(204).send();
    }
    catch (err) {
        next(err);
    }
});
// Error handler
function errorHandler(err, req, res, next) {
    console.log("Error caught:", err.message);
    if (err instanceof BadRequestError)
        res.status(400).json({ error: err.message });
    else if (err instanceof UnauthorizedError)
        res.status(401).json({ error: err.message });
    else if (err instanceof ForbiddenError)
        res.status(403).json({ error: err.message });
    else if (err instanceof NotFoundError)
        res.status(404).json({ error: err.message });
    else
        res.status(500).json({ error: "Something went wrong on our end" });
}
app.use(errorHandler);
app.listen(PORT, () => console.log(`Server is running at http://localhost:${PORT}`));
