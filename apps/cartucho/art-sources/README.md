# Arte do elenco aprovado

Gerada com a ferramenta nativa `image_gen`, a partir da prancha de sete personagens aprovada em 3 de dezembro de 2026. O arquivo `elenco-2026-12.json` registra os prompts completos, as fontes geradas e a disposição dos frames.

Os arquivos utilizados pelo jogo estão em `public/jogar/campanha/arte/`:

- `unidades/`: sete atlas WebP de 1024×1024 e sete retratos estáticos.
- `construcoes/`: sete desenhos independentes, um por produtor.
- `talentos/`: 33 ícones independentes, identificados pelo ID estável do talento.

Cada atlas tem quatro colunas e quatro linhas. As duas primeiras linhas formam oito frames de caminhada. A terceira tem quatro frames de ataque, com contato/disparo no terceiro. A quarta tem quatro frames de morte. O empacotamento mantém uma escala comum por personagem e uma linha de apoio em 240/256 da altura de cada célula, preservando os acessórios e a transparência. A configuração consumida pelo renderer fica em `sprites.mjs`.

O elenco aprovado é o da esquerda. As tropas da direita mantêm seus atlas cartoon verdes e amarelos existentes, com os mesmos atributos de combate por papel. As construções recebem a nova arte em ambas as facções; os nomes satíricos da direita são preservados.
