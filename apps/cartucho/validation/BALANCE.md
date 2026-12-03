# Campanha de trinta fases

Cada fase tem um ataque contínuo. Mamãe Falei, Pablo Marçal e Jair Bolsonaro entram após cerca de 78% dos reforços programados das fases 10, 20 e 30. Cada chefe tem um atlas próprio, é renderizado cinco vezes maior que uma tropa normal e possui corpo de colisão e alcance compatíveis. Mamãe Falei ataca em área à distância; Marçal tem investida; Bolsonaro convoca escoltas periodicamente.

## Produção

| Unidade | Ouro | Vida | Dano | Alcance |
|---|---:|---:|---:|---:|
| Estudante da Federal | 45 | 36 | 10 | 22 |
| Arqueiro Indígena | 75 | 22 | 16 | 160 |
| Pastor da Paróquia | 110 | 30 | 0 | 120 |
| Sindicalista | 90 | 135 | 8 | 24 |
| Brigadista do MST | 105 | 56 | 17 | 24 |
| Black Bloc | 120 | 27 | 15 | 115 |
| Professor de Teoria Crítica | 175 | 38 | 23 | 145 |

Todas as construções recrutam juntas a cada 10 segundos de combate. Os talentos de produção reduzem esse intervalo global. Construir ou evoluir altera o próximo lote sem reiniciar a barra. A coluna esquerda fica na retaguarda, a central no meio e a direita na frente. As cinco linhas mantêm a ordem de cima para baixo no campo. Ao retomar um save antigo, o progresso do ciclo vem do tempo de batalha salvo.

## Economia e progressão

Cada inimigo morto rende exatamente uma Alma, incluindo chefes e escoltas. Aliados mortos não rendem Almas. Hordas e fases não concedem Almas extras. Os abates continuam dando ouro, com recompensas maiores para tropas resistentes e titãs.

O Estudante da Federal está disponível desde o início. Os talentos de recrutamento seguem esta ordem: Sindicalista (25 Almas), Brigadista do MST (50), Arqueiro Indígena (75), Black Bloc (110), Pastor da Paróquia (150) e Professor de Teoria Crítica (200). Cada desbloqueio requer o anterior. Os primeiros reforços gerais custam 15–35; há pelo menos três opções acessíveis com as Almas da primeira fase. Os IDs dos talentos antigos são preservados. As Almas e os talentos permanecem após derrotas, permitindo melhorar a defesa antes de tentar a mesma fase novamente.

Cada fase começa com os 15 lotes livres. A verba inicial é 120 de ouro mais 35 por fase já avançada, além dos talentos. Tropas comuns, resistentes com ataque em área e atiradores se misturam nos reforços. As aberturas dos atos avançados são menores que as hordas seguintes para permitir construir a defesa com os ciclos mais lentos. A vida e o dano dos adversários crescem por fase. O intervalo entre reforços diminui conforme o ataque avança, sem esperar que os inimigos anteriores sejam abatidos.

## Movimento e salvamento

Sem adversários, os aliados seguem até a borda direita e nunca voltam ao antigo ponto intermediário. Contra titãs, o alcance considera o raio do alvo, permitindo que tropas corpo a corpo alcancem o chefe.

Continuar restaura a batalha, construções, cronômetros, vida, ouro, Almas, tropas e ataques em andamento. O salvamento periódico ocorre a cada três segundos de batalha e também ao sair para o menu ou fechar/ocultar a página. Novo jogo começa na fase um com talentos e Almas zerados. Saves antigos de vitória na sexta fase viram um ponto de continuação, preservando o progresso.

## Verificação

`node apps/cartucho/validation/balance.mjs mixed` executa a simulação real sem recursos, tropas ou talentos gratuitos. A estratégia compra construções e evoluções, aprende talentos com Almas obtidas em abates e pode tentar novamente após derrotas. A rota mista foi validada até a vitória na fase trinta; a rota de linha de frente cobre a abertura da campanha. A defesa sem compras deve perder na primeira fase.

Os testes cobrem os trinta estágios, chefes nos três marcos, recompensas por abate, custos e ordem de desbloqueio das unidades, produção sem recrutamento instantâneo, combate e cura sincronizados, persistência de referências dos ataques, compatibilidade de saves e ausência de recuo sem inimigos. As simulações verificam viabilidade e regressões; o ajuste fino de dificuldade continua a depender das partidas humanas.
