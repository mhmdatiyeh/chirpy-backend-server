import process from "process";
import type { MigrationConfig } from "drizzle-orm/migrator";

// Helper function: إذا المتغير مش موجود، نرمي خطأ
function envOrThrow(key: string): string {
  const value = process.env[key];
  if (!value) {
    throw new Error(`Missing environment variable: ${key}`);
  }
  return value;
}

// تحميل متغيرات البيئة من ملف .env
process.loadEnvFile();

// إعدادات الـ API
export type APIConfig = {
  fileserverHits: number;
  platform: string;
  polkaKey: string; // أضفنا المفتاح هنا
};

// إعدادات قاعدة البيانات
export type DBConfig = {
  url: string;
  migrationConfig: MigrationConfig;
};

// إعدادات JWT
export type JWTConfig = {
  secret: string;
};

// الكائن الرئيسي اللي يحتوي الثلاثة
export const config: {
  api: APIConfig;
  db: DBConfig;
  jwt: JWTConfig;
} = {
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