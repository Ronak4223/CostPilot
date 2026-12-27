/**
 * The public base URL of the site.
 *
 * configuredSiteUrl() returns ONLY a value the owner configured (NEXT_PUBLIC_SITE_URL, or Vercel's production URL).
 * It is the only base URL ever used inside emails, because a request's own host name can be forged by the caller.
 * siteUrl() adds a fallback for showing a link on screen to the person who made the request.
 */
export function configuredSiteUrl(): string | null {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (configured) return configured.replace(/\/$/, "");
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  return null;
}

export function siteUrl(request?: Request): string {
  return configuredSiteUrl() ?? (request ? new URL(request.url).origin : "http://localhost:3000");
}
