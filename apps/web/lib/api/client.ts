import { getApiBaseUrl } from "../env";

export type ApiFieldErrors = Record<string, string[]>;

export type ApiErrorPayload = {
  code?: string;
  message?: string;
  fieldErrors?: ApiFieldErrors;
  requestId?: string;
};

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly fieldErrors: ApiFieldErrors;
  readonly requestId?: string;

  constructor(
    status: number,
    payload: ApiErrorPayload = {},
    fallbackMessage = "The request could not be completed.",
  ) {
    super(payload.message || fallbackMessage);
    this.name = "ApiError";
    this.status = status;
    this.code = payload.code || "api_error";
    this.fieldErrors = payload.fieldErrors || {};
    this.requestId = payload.requestId;
  }
}

export type ApiClientOptions = {
  baseUrl?: string;
  getAccessToken?: () => Promise<string | undefined>;
  fetchImpl?: typeof fetch;
};

export type ApiRequestOptions = Omit<RequestInit, "body"> & {
  body?: unknown;
  query?: Record<string, string | number | boolean | null | undefined>;
};

export type ApiClient = {
  request<T>(path: string, options?: ApiRequestOptions): Promise<T>;
};

function normalizeBaseUrl(value: string): string {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error("The API base URL must be an absolute HTTP or HTTPS URL.");
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("The API base URL must use HTTP or HTTPS.");
  }

  return value.replace(/\/+$/, "");
}

async function parseResponse(response: Response): Promise<unknown> {
  if (response.status === 204) {
    return null;
  }

  const contentType = response.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    return response.json();
  }

  return response.text();
}

function parseErrorPayload(value: unknown): ApiErrorPayload {
  if (!value || typeof value !== "object") {
    return {};
  }

  const envelope = value as Record<string, unknown>;
  const payload = (
    envelope.error && typeof envelope.error === "object"
      ? envelope.error
      : envelope
  ) as Record<string, unknown>;
  if (Array.isArray(payload.fields)) {
    const fields: ApiFieldErrors = {};
    for (const item of payload.fields)
      if (
        item &&
        typeof item.field === "string" &&
        typeof item.message === "string"
      )
        (fields[item.field] ??= []).push(item.message);
    payload.fieldErrors = fields;
  }
  const fieldErrors = payload.fieldErrors;
  return {
    code: typeof payload.code === "string" ? payload.code : undefined,
    message: typeof payload.message === "string" ? payload.message : undefined,
    requestId:
      typeof payload.request_id === "string"
        ? payload.request_id
        : typeof payload.requestId === "string"
          ? payload.requestId
          : undefined,
    fieldErrors:
      fieldErrors && typeof fieldErrors === "object"
        ? (fieldErrors as ApiFieldErrors)
        : undefined,
  };
}

export function createApiClient(options: ApiClientOptions = {}): ApiClient {
  const baseUrl = normalizeBaseUrl(options.baseUrl || getApiBaseUrl());
  const fetchImpl = options.fetchImpl || fetch;

  return {
    async request<T>(path: string, requestOptions: ApiRequestOptions = {}) {
      const { body, query, headers, ...init } = requestOptions;
      const url = new URL(path.replace(/^\/+/, ""), `${baseUrl}/`);

      Object.entries(query || {}).forEach(([key, value]) => {
        if (value !== undefined && value !== null) {
          url.searchParams.set(key, String(value));
        }
      });

      const accessToken = options.getAccessToken
        ? await options.getAccessToken()
        : undefined;
      const requestHeaders = new Headers(headers);
      requestHeaders.set("Accept", "application/json");
      if (body !== undefined) {
        requestHeaders.set("Content-Type", "application/json");
      }
      if (accessToken) {
        requestHeaders.set("Authorization", `Bearer ${accessToken}`);
      }

      let response: Response;
      try {
        response = await fetchImpl(url, {
          ...init,
          headers: requestHeaders,
          body: body === undefined ? undefined : JSON.stringify(body),
        });
      } catch (error) {
        throw new ApiError(
          0,
          { code: "network_error" },
          error instanceof Error
            ? error.message
            : "The network request failed.",
        );
      }

      const payload = await parseResponse(response);
      if (!response.ok) {
        throw new ApiError(
          response.status,
          parseErrorPayload(payload),
          `The request failed with status ${response.status}.`,
        );
      }

      return payload as T;
    },
  };
}
