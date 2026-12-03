# Equilíbrio da campanha

A primeira fase começa com 75 de ouro e um Diretório Acadêmico. Cada fase seguinte acrescenta 35 de ouro à verba inicial, além das melhorias permanentes. Ouro não atravessa fases; Almas e talentos atravessam. A base tem 160 de vida antes das melhorias.

| Unidade | Construção | Ouro | Ciclo | Vida | Dano | Alcance | Papel |
|---|---|---:|---:|---:|---:|---:|---|
| Estudante da Federal | Diretório Acadêmico | 45 | 4,2 s | 36 | 10 | 22 | Infantaria acessível |
| Arqueiro Indígena | Casa de Cultura Indígena | 75 | 6 s | 22 | 16 | 160 | Dano à distância, frágil |
| Pastor da Paróquia | Paróquia Popular | 110 | 8,5 s | 30 | 15 | 120 | Cura 7 ou lança magia, compartilhando o tempo de ataque |
| Sindicalista | Sede do Sindicato | 90 | 8 s | 135 | 8 | 24 | Absorve dano na frente |
| Brigadista do MST | Acampamento do MST | 105 | 8 s | 56 | 17 | 24 | Golpe em área, primeira investida 40% mais forte |
| Black Bloc | Ocupação Urbana | 120 | 9 s | 27 | 13 | 115 | Ataque em área a média distância |
| Professor de Teoria Crítica | Departamento de Humanas | 175 | 12 s | 38 | 23 | 145 | Magia em área, reduz velocidade em 30% por 1,4 s |

Os valores de dano são por ataque. Os intervalos de ataque variam por unidade. O nível da construção aumenta a quantidade recrutada por ciclo de um até três. Evoluir custa 75% e 125% do preço de uma construção nova, arredondado para cima.

Abates rendem 4 de ouro para tropas comuns, 9 para resistentes e 6 para atiradores. A redução dessas recompensas contém o acúmulo excessivo de tropas e torna a escolha entre construir e evoluir relevante. As hordas misturam os três tipos e aumentam vida e dano por fase. Inimigos resistentes atingem uma pequena área. Brechas causam metade do dano normal à base para permitir uma tentativa de recuperação. Cada horda rende uma Alma e a fase concluída rende uma Alma extra.

Talentos gerais de dano foram reduzidos para que desbloqueios e composição continuem relevantes. Os IDs existentes foram preservados; o antigo ramo de cura agora melhora os pastores. O elenco da esquerda usa os sete personagens aprovados. A direita mantém seus desenhos anteriores e estatísticas equivalentes.

## Verificação reproduzível

Execute `node apps/cartucho/validation/balance.mjs`. O simulador chama as mesmas funções de construção, evolução, talentos e combate utilizadas pelo HUD. Não injeta recursos nem unidades. Os bots escolhem uma ação a cada meio segundo e guardam Almas quando o próximo talento desejado ainda não é acessível.

Os testes exigem que as estratégias de composição mista e linha de frente concluam as seis fases, com baixas entre os aliados e exatamente três recompensas de horda por fase. A defesa sem investimento deve perder na primeira fase. Isso protege a campanha contra regressões que a tornem impossível ou permitam vencer sem jogar. Bots com decisões regulares não substituem testes humanos de dificuldade e diversão.

## Resultado desta calibração

| Fase | Composição mista | Linha de frente | Inimigos repelidos |
|---|---:|---:|---:|
| 1 | 63 s / 3 construções | 79 s / 4 construções | 51 |
| 2 | 79 s / 5 construções | 123 s / 5 construções | 89 |
| 3 | 88 s / 6 construções | 143 s / 8 construções | 117 |
| 4 | 89 s / 8 construções | 135 s / 10 construções | 162 |
| 5 | 101 s / 10 construções | 152 s / 13 construções | 187 |
| 6 | 113 s / 11 construções | 160 s / 15 construções | 230 |

A defesa sem compras perde em 78 segundos. A composição mista perde de 24 a 161 aliados por fase; a estratégia de linha de frente, de 62 a 456. Ambas preservam a base com o ritmo regular dos bots. A rota de linha de frente exige mais reposição e demora mais para encerrar as hordas.
