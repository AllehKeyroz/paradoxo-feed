# Paradoxo // Feed de Recados

Para mandar um recado para a plaquinha pelo app ou site do GitHub (sem token):

1. **Mensagem:** edite o arquivo `mensagem.txt` e salve (commit).
2. **Foto (opcional):** suba uma imagem chamada `foto.jpg` ou `foto.png` na raiz do repositório (para mandar só texto, apague a foto).
3. A GitHub Action converte a foto para `160x120` RGB565 (`photo.bin`) e atualiza `paradoxo.json` automaticamente em ~20 segundos.
