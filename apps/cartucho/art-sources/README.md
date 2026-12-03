# Arte do elenco aprovado

Gerada com a ferramenta nativa `image_gen`, a partir da prancha de sete personagens aprovada em 3 de dezembro de 2026. O arquivo `elenco-2026-12.json` registra os prompts completos, as fontes geradas e a disposição dos frames.

Os arquivos utilizados pelo jogo estão em `public/jogar/campanha/arte/`:

- `unidades/`: sete atlas WebP de 1024×1024 e sete retratos estáticos.
- `construcoes/`: sete desenhos independentes, um por produtor.
- `talentos-a/`: 33 cenas cartoon no estilo A aprovado, identificadas pelo ID estável do talento. Os ícones antigos de `talentos/` ficam como versão anterior.
- `chefes/`: três atlas animados de titãs, com a mesma disposição de 16 frames e tamanho de renderização cinco vezes maior.

Cada atlas tem quatro colunas e quatro linhas. As duas primeiras linhas formam oito frames de caminhada. A terceira tem quatro frames de ataque, com contato/disparo no terceiro. A quarta tem quatro frames de morte. O empacotamento mantém uma escala comum por personagem e uma linha de apoio em 240/256 da altura de cada célula, preservando os acessórios e a transparência. A configuração consumida pelo renderer fica em `sprites.mjs`.

Caminhoneiro, Motociateiro, Fiscal de Corrente, Profeta do Grupo e Faria Limer têm atlas próprios de 640×640, feitos a partir das poses aprovadas com a ferramenta nativa `image_gen`. À terceira linha, a Profeta usa o gesto de cura. As tropas básicas da direita usam os atlas cartoon anteriores. A arte das construções é compartilhada entre as facções.

As cenas dos talentos foram geradas com a ferramenta nativa `image_gen`, seguindo apenas a coluna A da comparação aprovada. Prompts completos e arquivos finais estão em `talentos-cartoon-a.json`. As imagens ocupam o interior recortado da moldura do nó; o nível usa um pequeno fundo escuro para manter o contraste.

Os chefes são Mamãe Falei (fase 10), Pablo Marçal (fase 20) e Jair Bolsonaro (fase 30). Prompts e arquivos estão em `chefes-2026-12.json`.
