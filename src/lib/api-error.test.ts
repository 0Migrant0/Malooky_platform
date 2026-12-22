import { afterEach, describe, expect, it, vi } from "vitest";
import { apiErrorResponse, classifyApiErrorStatus, unexpectedApiError } from "./api-error";

afterEach(() => vi.restoreAllMocks());

describe("shared API error contract", () => {
  it("classifies common HTTP statuses", () => {
    expect(classifyApiErrorStatus(400)).toBe("validation");
    expect(classifyApiErrorStatus(401)).toBe("authentication");
    expect(classifyApiErrorStatus(403)).toBe("authorization");
    expect(classifyApiErrorStatus(404)).toBe("not_found");
    expect(classifyApiErrorStatus(409)).toBe("conflict");
    expect(classifyApiErrorStatus(429)).toBe("rate_limit");
    expect(classifyApiErrorStatus(503)).toBe("unavailable");
    expect(classifyApiErrorStatus(500)).toBe("unexpected");
  });

  it("preserves recognized client-safe messages and the exact status", async () => {
    const response = apiErrorResponse(429, "محاولات كثيرة، انتظر قليلاً", "login");

    expect(response.status).toBe(429);
    expect(await response.json()).toEqual({ error: "محاولات كثيرة، انتظر قليلاً" });
  });

  it("sanitizes unknown failures and logs only route path and classification", async () => {
    const secret = "provider token=super-secret database.internal";
    const logger = vi.spyOn(console, "error").mockImplementation(() => {});
    const response = unexpectedApiError("/api/stripe/checkout?token=private", new Error(secret), "checkout");

    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: "تعذّر بدء عملية الدفع، حاول مرة أخرى." });
    expect(JSON.stringify(logger.mock.calls)).not.toContain(secret);
    expect(JSON.stringify(logger.mock.calls)).not.toContain("private");
    expect(logger).toHaveBeenCalledWith("[api-error]", {
      route: "/api/stripe/checkout",
      classification: "unexpected",
    });
  });

  it("maps a unique-constraint violation to 409 with a clear duplicate message", async () => {
    const logger = vi.spyOn(console, "error").mockImplementation(() => {});
    const duplicate = { code: "23505", message: 'duplicate key value violates unique constraint "courses_slug_key"' };

    const response = unexpectedApiError("/api/admin/action", duplicate);

    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error: "قيمة مكررة — هذا الرابط أو المعرّف مستخدم مسبقاً. اختر قيمة أخرى." });
    expect(logger).toHaveBeenCalledWith("[api-error]", { route: "/api/admin/action", classification: "conflict" });
  });

  it("falls back to the error text when the SQLSTATE code is missing", async () => {
    const logger = vi.spyOn(console, "error").mockImplementation(() => {});
    const duplicateWithoutCode = { message: "duplicate key value violates unique constraint \"coupons_pkey\"" };

    const response = unexpectedApiError("/api/admin/action", duplicateWithoutCode);

    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error: "قيمة مكررة — هذا الرابط أو المعرّف مستخدم مسبقاً. اختر قيمة أخرى." });
    expect(logger).toHaveBeenCalledWith("[api-error]", { route: "/api/admin/action", classification: "conflict" });
  });

  it("maps a foreign-key violation to 400 with a clear related-record message", async () => {
    const logger = vi.spyOn(console, "error").mockImplementation(() => {});
    const missingParent = {
      code: "23503",
      message: 'insert or update on table "levels" violates foreign key constraint "levels_course_id_fkey"',
    };

    const response = unexpectedApiError("/api/admin/action", missingParent);

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "أحد السجلات المرتبطة غير موجود. حدّث الصفحة ثم أعد المحاولة." });
    expect(logger).toHaveBeenCalledWith("[api-error]", { route: "/api/admin/action", classification: "validation" });
  });

  it("maps GoTrue's duplicate-email rejection to 409 without exposing provider text", async () => {
    const logger = vi.spyOn(console, "error").mockImplementation(() => {});
    const emailExists = { code: "email_exists", message: "User already registered", status: 422 };

    const response = unexpectedApiError("/api/admin/action", emailExists);

    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error: "البريد الإلكتروني مستخدم مسبقاً." });
    expect(JSON.stringify(logger.mock.calls)).not.toContain("User already registered");
  });

  it("reports missing server configuration as a 503 with a safe localized message", async () => {
    const logger = vi.spyOn(console, "error").mockImplementation(() => {});
    const configurationError = new Error("Supabase env missing");
    configurationError.name = "SupabaseConfigurationError";

    const response = unexpectedApiError("/api/admin/action", configurationError);

    expect(response.status).toBe(503);
    expect(classifyApiErrorStatus(response.status)).toBe("unavailable");
    expect(await response.json()).toEqual({ error: "الخدمة غير مهيأة حالياً، حاول مرة أخرى لاحقاً." });
    expect(logger).toHaveBeenCalledWith("[api-error]", { route: "/api/admin/action", classification: "unavailable" });
  });

  it("reports an unreachable auth provider as 503, not 500", async () => {
    const logger = vi.spyOn(console, "error").mockImplementation(() => {});
    const fetchFailure = Object.assign(new Error("TypeError: fetch failed"), {
      name: "AuthRetryableFetchError",
      status: 0,
    });

    const response = unexpectedApiError("/api/auth/login", fetchFailure, "login");

    expect(response.status).toBe(503);
    expect(classifyApiErrorStatus(response.status)).toBe("unavailable");
    expect(await response.json()).toEqual({
      error: "قاعدة البيانات غير متاحة الآن — الخدمة قيد الاستعادة. حاول مرة أخرى بعد قليل.",
    });
    expect(logger).toHaveBeenCalledWith("[api-error]", { route: "/api/auth/login", classification: "unavailable" });
  });

  it("reports an unreachable database as 503 for PostgREST fetch failures", async () => {
    const logger = vi.spyOn(console, "error").mockImplementation(() => {});
    const fetchFailure = { code: "", message: "TypeError: fetch failed", details: "" };

    const response = unexpectedApiError("/api/auth/login", fetchFailure, "login");

    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({
      error: "قاعدة البيانات غير متاحة الآن — الخدمة قيد الاستعادة. حاول مرة أخرى بعد قليل.",
    });
    expect(logger).toHaveBeenCalledWith("[api-error]", { route: "/api/auth/login", classification: "unavailable" });
  });

  it("reports the workerd fetch failure shape (internal error; reference) as 503", async () => {
    const logger = vi.spyOn(console, "error").mockImplementation(() => {});
    const workerdFailure = Object.assign(new Error("internal error; reference = b5tegjklt2momnrf9svn2t9v"), {
      remote: true,
    });

    const response = unexpectedApiError("/api/auth/login", workerdFailure, "login");

    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({
      error: "قاعدة البيانات غير متاحة الآن — الخدمة قيد الاستعادة. حاول مرة أخرى بعد قليل.",
    });
    expect(logger).toHaveBeenCalledWith("[api-error]", { route: "/api/auth/login", classification: "unavailable" });
  });

  it("reports a nested network cause and a status-0 wrapper as 503", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const wrapped = new Error("request failed", { cause: new Error("getaddrinfo ENOTFOUND db.example.co") });
    const zeroStatus = { name: "AuthApiError", status: 0, message: "unknown" };

    expect((await unexpectedApiError("/api/auth/login", wrapped, "login").json()).error).toBeDefined();
    expect(unexpectedApiError("/api/auth/login", wrapped, "login").status).toBe(503);
    expect(unexpectedApiError("/api/auth/login", zeroStatus, "login").status).toBe(503);
  });

  it("reports the Cloudflare shape (AuthRetryableFetchError status 530, no message) as 503", async () => {
    const logger = vi.spyOn(console, "error").mockImplementation(() => {});
    const cloudflareFailure = Object.assign(new Error(""), {
      name: "AuthRetryableFetchError",
      status: 530,
    });

    const response = unexpectedApiError("/api/auth/login", cloudflareFailure, "login");

    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({
      error: "قاعدة البيانات غير متاحة الآن — الخدمة قيد الاستعادة. حاول مرة أخرى بعد قليل.",
    });
    expect(logger).toHaveBeenCalledWith("[api-error]", { route: "/api/auth/login", classification: "unavailable" });
  });

  it("keeps real bugs as 500 even when the route talks to Supabase", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});

    const response = unexpectedApiError("/api/auth/login", new TypeError("x is not a function"), "login");

    expect(response.status).toBe(500);
  });
});
