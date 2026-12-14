import { NextResponse } from "next/server";
import { ZodError } from "zod";

export type ApiErrorCode = "BAD_REQUEST" | "UNAUTHORIZED" | "NOT_FOUND" | "PAYLOAD_TOO_LARGE" | "INTERNAL_ERROR";

export function apiError(code: ApiErrorCode, message: string, status: number, fieldErrors?: Record<string, string[]>) {
  return NextResponse.json(
    {
      error: {
        code,
        message,
        fieldErrors,
      },
    },
    { status }
  );
}

export function validationError(error: ZodError) {
  return apiError("BAD_REQUEST", "Invalid request body", 400, zodFieldErrors(error));
}

export function safeRouteError(error: unknown) {
  if (error instanceof ZodError) return validationError(error);

  if (error instanceof SyntaxError) {
    return apiError("BAD_REQUEST", "Invalid JSON body", 400);
  }

  const message = process.env.NODE_ENV === "production" ? "Internal server error" : errorMessage(error);
  return apiError("INTERNAL_ERROR", message, 500);
}

function zodFieldErrors(error: ZodError): Record<string, string[]> {
  const fields: Record<string, string[]> = {};

  for (const issue of error.issues) {
    const path = issue.path.join(".") || "body";
    fields[path] = [...(fields[path] || []), issue.message];
  }

  return fields;
}

function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  return "Unknown error";
}
