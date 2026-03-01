import process from "process";
// Helper function: إذا المتغير مش موجود، نرمي خطأ
function envOrThrow(key) {
    const value = process.env[key];
    if (!value) {
        throw new Error(`Missing environment variable: ${key}`);
    }
    return value;
}
// تحميل متغيرات البيئة من ملف .env
process.loadEnvFile();
// الكائن الرئيسي اللي يحتوي الثلاثة
export const config = {
    api: {
        fileserverHits: 0,
        platform: envOrThrow("PLATFORM"), // نقرأ PLATFORM من .env
        polkaKey: envOrThrow("POLKA_KEY"), // نقرأ POLKA_KEY من .env
    },
    db: {
        url: envOrThrow("DB_URL"),
        migrationConfig: {
            migrationsFolder: "./src/db/migrations",
        },
    },
    jwt: {
        secret: envOrThrow("JWT_SECRET"),
    },
};
