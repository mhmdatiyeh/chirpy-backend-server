import { describe, it, expect } from "vitest";
import { makeJWT, validateJWT } from "./auth.js";
describe("JWT", () => {
    const secret = "supersecret";
    const userID = "12345";
    it("should create and validate a JWT", () => {
        const token = makeJWT(userID, 60, secret);
        const result = validateJWT(token, secret);
        expect(result).toBe(userID);
    });
    it("should reject expired JWT", () => {
        const token = makeJWT(userID, -10, secret); // انتهى قبل ما يبدأ
        expect(() => validateJWT(token, secret)).toThrow();
    });
    it("should reject JWT with wrong secret", () => {
        const token = makeJWT(userID, 60, secret);
        expect(() => validateJWT(token, "wrongsecret")).toThrow();
    });
});
