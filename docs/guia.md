# Guia da feature "Conteúdos": requisitos

Reescrito como requisitos a partir do guia e das telas enviados em 02/01/2027. A coluna "Passo" aponta para o blueprint.

## Criar e mostrar
| ID | Requisito | Passo |
|---|---|---|
| C1 | Lista de Conteúdos com busca e filtros por nome, tipo e tag | P3 |
| C2 | Criar: nome e texto obrigatórios, o resto opcional | P2, P3 |
| C3 | Enviar para cena (ícone no Palco) e Abrir agora (leitura na tela de quem pode ver) | P3 |
| C4 | Menu do ícone: editar, mover, mudar visibilidade, fixar, tirar da cena | P3 |
| C5 | Tirar da cena não apaga o Conteúdo | P3 |
| C6 | Prévias de Narrador, Jogador e OBS | P4 |
| C7 | Fixado fica acessível pelo menu do personagem, mesmo sem ícone na cena | P3, P9 |
| C8 | Tipo, ícone e cor do marcador | P2, P3 |

## Quem vê
| ID | Requisito | Passo |
|---|---|---|
| V1 | Oculto para todos, Só narrador, Todos, Jogadores selecionados (por personagem) | P2 |
| V2 | A visibilidade inicial vale ao enviar para a cena | P3 |
| V3 | Mudança durante o jogo reflete na hora; revogar fecha a leitura e some o ícone | P3 |
| V4 | "Mostrar no OBS e para Espectadores" é uma chave separada | P2, P4 |
| V5 | No Dossiê, cada pessoa vê só os documentos liberados para ela | P8 |

## Modelos de apresentação
| ID | Requisito | Passo |
|---|---|---|
| M1 | 12 modelos: Padrão, Livro, Cartão (vira a cada `#`), Pergaminho, Correspondência (envelope, frente e verso, anexos), Terminal (registros e comandos, com `ajuda`), Dossiê (abas e comparação), Jornal, Galeria (legenda, verso, zoom, comparação), Cronologia (filtro), Painel espacial (pontos), Dispositivo | P4, P8, P10 |
| M2 | Tema visual separado do modelo | P8 |
| M3 | Marca `<page>` divide o texto; cada modelo interpreta a divisão | P4 |
| M4 | Trocar o modelo não apaga o texto | P8 |
| M5 | Leitura guiada em alguns modelos | P4, P8 |
| M6 | Galeria, Cronologia e Painel espacial usam listas próprias | P8 |

## Editor
| ID | Requisito | Passo |
|---|---|---|
| E1 | Barra de estilos, títulos e sumário automático | P4 |
| E2 | Imagem do Acervo (NPCs, cenários, itens) ou por endereço | P4 |
| E3 | Prévia sem fechar o cadastro | P4 |
| E4 | Limite de 100 mil caracteres, com contador | P4 |
| E5 | Card de arma ou poder do acervo, com os dados escolhidos | P9 |
| E6 | Markdown direto e Ajuda Markdown | P4 |

## Puzzles
| ID | Requisito | Passo |
|---|---|---|
| Z1 | Enunciado visível, resposta do jogador, trecho protegido liberado ao acertar | P6 |
| Z2 | Inserido pelo editor; só vale depois de salvar o Conteúdo | P6 |
| Z3 | Aceitar sem acento e sem diferenciar maiúsculas | P6 |
| Z4 | Um por jogador ou um pela mesa | P6 |
| Z5 | Limite de tentativas e espera; espera 0 exige liberação do Narrador | P6 |
| Z6 | Dica após N erros | P6 |
| Z7 | Puzzle dentro de trecho protegido | P6 |
| Z8 | Painel: quem resolveu, quem tenta, solução, Liberar para a mesa, Reiniciar | P6 |
| Z9 | Teste do Narrador não gasta tentativa nem fica gravado | P6 |
| Z10 | O que o jogador resolveu continua aberto na próxima leitura | P6 |
| Z11 | 10 tipos: Palavra ou código, Sequência (com Embaralhar), Interruptores, Seleção, Ordenar, Combinar (distrações), Girar, Montar (corta a imagem), Conectar (fundo de mapa), Rota (fundo e caminhos falsos) | P6, P7 |
| Z12 | Aviso quando a solução é igual à posição inicial | P7 |

## Dispositivo
| ID | Requisito | Passo |
|---|---|---|
| D1 | Baú, mandala, disco cifrador ou painel | P10 |
| D2 | Um controle por puzzle, posicionável sobre a imagem; controle só de leitura é permitido | P10 |
| D3 | Saída aparece quando tudo estiver resolvido | P10 |

## Leitura
| ID | Requisito | Passo |
|---|---|---|
| L1 | Abrir pelo ícone, pelo menu do personagem ou automaticamente | P3, P4 |
| L2 | Setas, deslizar e zoom, em computador e celular | P4, P9 |
| L3 | O puzzle mostra as tentativas restantes | P6 |
