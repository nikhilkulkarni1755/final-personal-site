// Cloudflare already knows a visitor's rough location, so no outside service has to see their IP.
export const onRequest = ({ request: { cf } }) =>
  Response.json({ city: cf?.city ?? null, state: cf?.region ?? null, country: cf?.country ?? null });
