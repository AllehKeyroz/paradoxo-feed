const OWNER = 'AllehKeyroz';
const REPO = 'paradoxo-feed';
const BRANCH = 'main';

async function githubRequest(path, token, options = {}) {
  const res = await fetch(`https://api.github.com/repos/${OWNER}/${REPO}/contents/${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'User-Agent': 'paradoxo-feed-vercel',
      'Content-Type': 'application/json',
      ...(options.headers || {})
    }
  });
  return res;
}

async function getFileSha(path, token) {
  const res = await githubRequest(`${path}?ref=${BRANCH}`, token, { method: 'GET' });
  if (res.status === 404) return null;
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`GitHub GET ${path} falhou (${res.status}): ${txt}`);
  }
  const json = await res.json();
  return json.sha || null;
}

async function putFile(path, contentBase64, commitMessage, token) {
  const sha = await getFileSha(path, token);
  const body = {
    message: commitMessage,
    content: contentBase64,
    branch: BRANCH
  };
  if (sha) body.sha = sha;

  const res = await githubRequest(path, token, {
    method: 'PUT',
    body: JSON.stringify(body)
  });

  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`GitHub PUT ${path} falhou (${res.status}): ${txt}`);
  }
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const panelPass = process.env.PANEL_PASS;
  const ghToken = process.env.GITHUB_TOKEN;

  if (!panelPass || !ghToken) {
    return res.status(500).json({ error: 'Servidor sem PANEL_PASS ou GITHUB_TOKEN configurado.' });
  }

  const { password, message = '', has_image = false, image_b64 = null } = req.body || {};

  if (!password || password !== panelPass) {
    return res.status(401).json({ error: 'Senha incorreta.' });
  }

  const cleanMessage = String(message).trim().slice(0, 140);
  const hasImage = Boolean(has_image && image_b64);

  if (!cleanMessage && !hasImage) {
    return res.status(400).json({ error: 'Informe uma mensagem ou uma foto.' });
  }

  try {
    if (hasImage) {
      const expectedBytes = 160 * 120 * 2;
      const buf = Buffer.from(image_b64, 'base64');
      if (buf.length !== expectedBytes) {
        return res.status(400).json({ error: 'Imagem inválida (tamanho inesperado).' });
      }
      await putFile('photo.bin', image_b64, 'Update photo.bin via Paradoxo panel [skip ci]', ghToken);
    }

    const id = Math.floor(Date.now() / 1000);
    const payload = {
      id,
      message: cleanMessage,
      has_image: hasImage,
      image_w: 160,
      image_h: 120
    };

    const jsonB64 = Buffer.from(JSON.stringify(payload, null, 2) + '\n', 'utf8').toString('base64');
    await putFile('paradoxo.json', jsonB64, 'Update paradoxo.json via Paradoxo panel [skip ci]', ghToken);

    return res.status(200).json({ ok: true, id });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Erro ao publicar no GitHub.' });
  }
};
