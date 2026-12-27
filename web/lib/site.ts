/** The address people know. Set SITE_URL when you run a copy of your own. */
export function siteUrl(env: NodeJS.ProcessEnv = process.env): string {
  if (env.SITE_URL) return env.SITE_URL;
  if (env.VERCEL_ENV === 'production') return 'https://mohar-cards.vercel.app';
  return env.VERCEL_URL ? `https://${env.VERCEL_URL}` : 'http://localhost:3000';
}
