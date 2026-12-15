const OWNER = 'AllehKeyroz';
const REPO = 'paradoxo-feed';
const BRANCH = 'main';

let lastHeartbeatWriteSec = 0;

async function ghGet(path, token) {
  const headers = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'paradoxo-feed-vercel'
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  return fetch(`https://api.github.com/repos/${OWNER}/${REPO}/contents/${path}?ref=${BRANCH}`, {
    method: 'GET',
    headers,
    cache: 'no-store'
  });
}

async function recordHeartbeat(token) {
  if (!token) return;
  const nowSec = Math.floor(Date.now() / 1000);
  if (nowSec - lastHeartbeatWriteSec < 120) return;
  lastHeartbeatWriteSec = nowSec;

  try {
    let sha = null;
    const getRes = await ghGet('status.json', token);
    if (getRes.ok) {
      const existing = await getRes.json();
      sha = existing.sha || null;
    }

    const payload = { last_seen: nowSec };
    const body = {
      message: 'Device heartbeat [skip ci]',
      content: Buffer.from(JSON.stringify(payload) + '\n', 'utf8').toString('base64'),
      branch: BRANCH
    };
    if (sha) body.sha = sha;

    await fetch(`https://api.github.com/repos/${OWNER}/${REPO}/contents/status.json`, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/vnd.github+json',
        'User-Agent': 'paradoxo-feed-vercel',
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(body)
    });
  } catch (_) {
    // Heartbeat nunca deve derrubar a leitura do feed
  }
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  const token = process.env.GITHUB_TOKEN || '';

  // Registra que a placa está viva (no máximo 1 commit a cada 2 min)
  if (req.query && req.query.device === '1') {
    await recordHeartbeat(token);
  }

  try {
    const ghRes = await ghGet('paradoxo.json', token);
    if (!ghRes.ok) {
      return res.status(502).json({ error: `GitHub ${ghRes.status}` });
    }
    const data = await ghRes.json();
    const raw = Buffer.from(data.content || '', 'base64').toString('utf8');
    const parsed = JSON.parse(raw);
    parsed.server_time = Math.floor(Date.now() / 1000);
    return res.status(200).json(parsed);
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Erro ao ler feed' });
  }
};
