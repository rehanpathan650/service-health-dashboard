import "server-only";
import { accessProblem, sessionFromRequest } from "./auth";
import { serviceNames } from "./dataset";
import type { ApiError } from "./types";
import { parseUsageQuery, type Parsed, type UsageQuery } from "./usage-query";

/** Never stored: a shared cache, or a browser after signing out, must not replay the data. */
const CACHE_CONTROL = "private, no-store";

/** A problem with the request itself. Its message is written for the caller. */
export class BadRequestError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly details: string[],
  ) {
    super(message);
  }
}

/**
 * Shared handling for every data endpoint: check access, validate the query, run the handler,
 * set cache headers and shape any error. `respond` returns a JSON body or its own Response.
 */
export function handleApiRequest<Q>(
  request: Request,
  parse: (params: URLSearchParams, knownServices: string[]) => Parsed<Q>,
  respond: (query: Q) => Response | { data: unknown; meta: unknown },
): Response {
  try {
    const problem = accessProblem(sessionFromRequest(request));
    if (problem) {
      const { status, code, message } = problem;
      return errorResponse(status, { code, message });
    }

    const parsed = parse(new URL(request.url).searchParams, serviceNames);
    if (!parsed.ok) {
      throw new BadRequestError(
        "invalid_query",
        "One or more filters are not valid.",
        parsed.details,
      );
    }
    const result = respond(parsed.query);
    const response = result instanceof Response ? result : Response.json(result);
    response.headers.set("Cache-Control", CACHE_CONTROL);
    return response;
  } catch (error) {
    if (error instanceof BadRequestError) {
      const { code, message, details } = error;
      return errorResponse(400, { code, message, details });
    }
    console.error("Usage API failed", error);
    return errorResponse(500, {
      code: "internal_error",
      message: "Usage data could not be loaded.",
    });
  }
}

export const handleUsageRequest = (
  request: Request,
  respond: (query: UsageQuery) => Response | { data: unknown; meta: unknown },
) => handleApiRequest(request, parseUsageQuery, respond);

const errorResponse = (status: number, error: ApiError["error"]) =>
  Response.json({ error } satisfies ApiError, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
