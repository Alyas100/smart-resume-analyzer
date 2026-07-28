/**
 * Resolves the public site URL for OAuth redirects.
 * Prefers NEXT_PUBLIC_SITE_URL; falls back to request headers or origin.
 */
export function getSiteUrl(request: Request): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "");
  if (configured) {
    return configured;
  }

  const url = new URL(request.url);
  const forwardedHost = request.headers.get("x-forwarded-host");
  const forwardedProto = request.headers.get("x-forwarded-proto");

  if (forwardedHost) {
    const protocol = forwardedProto ?? "https";
    return `${protocol}://${forwardedHost}`;
  }

  return url.origin;
}

/**
 * Origin used when redirecting after OAuth callback (handles proxies in production).
 */
export function getRedirectOrigin(request: Request): string {
  return getSiteUrl(request);
}
