const allowedHosts = [
  ...(process.env.NG_ALLOWED_HOSTS?.split(',') ?? []),
  process.env.VERCEL_URL,
  process.env.VERCEL_PROJECT_PRODUCTION_URL,
  process.env.VERCEL_BRANCH_URL,
  'localhost',
  '127.0.0.1',
]
  .map((host) => host?.trim())
  .filter(Boolean);

process.env.NG_ALLOWED_HOSTS = [...new Set(allowedHosts)].join(',');

const { reqHandler } = await import('../dist/frontend/server/server.mjs');

export default function handler(req, res) {
  const [pathname, ...queryParts] = (req.url ?? '/').split('?');
  let appPath = pathname.replace(/^\/api(?=\/|$)/, '') || '/';

  if (appPath === '/__root') {
    appPath = '/';
  }

  req.url = `${appPath}${queryParts.length ? `?${queryParts.join('?')}` : ''}`;
  return reqHandler(req, res);
}
