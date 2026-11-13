export type WebConfig = {
  locale: string;
  currency: string;
};

export function getWebConfig(): WebConfig {
  return {
    locale: process.env.NEXT_PUBLIC_DEFAULT_LOCALE?.trim() || "es-MX",
    currency: process.env.NEXT_PUBLIC_DEFAULT_CURRENCY?.trim() || "MXN",
  };
}

export function getApiBaseUrl(): string {
  const value = process.env.API_BASE_URL?.trim();

  if (!value) {
    throw new Error("API_BASE_URL is required before making an API request.");
  }

  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error("API_BASE_URL must be an absolute HTTP or HTTPS URL.");
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("API_BASE_URL must use HTTP or HTTPS.");
  }

  return value.replace(/\/+$/, "");
}
