const RETRYABLE_STATUSES = new Set([429, 500, 502, 503, 504]);

function retryAfterMs(value) {
  if (!value) return null;
  const seconds = Number(value);
  if (Number.isFinite(seconds) && seconds >= 0) return Math.min(30000, seconds * 1000);
  const date = Date.parse(value);
  return Number.isFinite(date) ? Math.max(0, Math.min(30000, date - Date.now())) : null;
}

async function fetchAssetWithRetry(url, options = {}) {
  const fetchImpl = options.fetchImpl || fetch;
  const wait = options.wait || (ms => new Promise(resolve => setTimeout(resolve, ms)));
  const maxRetries = Number.isInteger(options.maxRetries) ? Math.max(0, options.maxRetries) : 3;

  for (let attempt = 0; ; attempt++) {
    const response = await fetchImpl(url, {
      headers: { 'User-Agent': 'RazerCut/0.6.16 (desktop asset downloader)', accept: 'image/*, video/*, */*' },
      signal: AbortSignal.timeout(60000),
      redirect: 'follow'
    });
    if (response.ok) return response;
    if (!RETRYABLE_STATUSES.has(response.status) || attempt >= maxRetries) {
      if (response.status === 429) {
        throw new Error('The asset source is temporarily rate-limiting downloads. Wait 30–60 seconds, then try adding the asset again.');
      }
      throw new Error('Could not download AI asset (' + response.status + ').');
    }
    const delay = retryAfterMs(response.headers?.get?.('retry-after')) ?? Math.min(1000 * (2 ** attempt), 8000);
    await wait(delay);
  }
}

module.exports = { fetchAssetWithRetry, retryAfterMs };
