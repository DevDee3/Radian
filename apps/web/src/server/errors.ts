export type ErrorCode =
  | "bad_request" | "validation_failed" | "unauthorized" | "forbidden" | "not_found"
  | "conflict" | "rate_limited" | "upstream_error" | "internal_error";

const STATUS: Record<ErrorCode, number> = {
  bad_request: 400, validation_failed: 422, unauthorized: 401, forbidden: 403, not_found: 404,
  conflict: 409, rate_limited: 429, upstream_error: 502, internal_error: 500,
};

export class ApiError extends Error {
  readonly status: number;
  constructor(readonly code: ErrorCode, message: string, readonly details?: unknown, readonly headers?: Record<string, string>) {
    super(message);
    this.status = STATUS[code];
  }
}
export const notFound = (what: string) => new ApiError("not_found", `${what} not found`);
export const forbidden = (msg = "Not allowed") => new ApiError("forbidden", msg);
export const unauthorized = (msg = "Authentication required") => new ApiError("unauthorized", msg);
export const conflict = (msg: string) => new ApiError("conflict", msg);
export const badRequest = (msg: string, details?: unknown) => new ApiError("bad_request", msg, details);
