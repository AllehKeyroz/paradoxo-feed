const OWNER = 'AllehKeyroz';
const REPO = 'paradoxo-feed';
const BRANCH = 'main';
const ONLINE_WINDOW_SEC = 180; // considera online se conectou nos últimos 3 min

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  const token = process.env.GITHUB_TOKEN || '';

  try {
    const headers = {
      Accept: 'application/vnd.github+json',
      'User-Agent': 'paradoxo-feed-vercel'
    };
    if (token) headers.Authorization = `Bearer ${token}`;

    const ghRes = await fetch(
      `https://api.github.com/repos/${OWNER}/${REPO}/contents/status.json?ref=${BRANCH}`,
      { method: 'GET', headers, cache: 'no-store' }
    );

    if (ghRes.status === 404) {
      return res.status(200).json({ online: false, last_seen: null, seconds_ago: null });
    }
    if (!ghRes.ok) {
      return res.status(502).json({ error: `GitHub ${ghRes.status}` });
    }

    const file = await ghRes.json();
    const parsed = JSON.parse(Buffer.from(file.content || '', 'base64').toString('utf8'));
    const lastSeen = Number(parsed.last_seen || 0);
    const nowSec = Math.floor(Date.now() / 1000);
    const secondsAgo = lastSeen > 0 ? Math.max(0, nowSec - lastSeen) : null;
    const online = secondsAgo !== null && secondsAgo <= ONLINE_WINDOW_SEC;

    return res.status(200).json({ online, last_seen: lastSeen || null, seconds_ago: secondsAgo });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Erro ao consultar status' });
  }
};
