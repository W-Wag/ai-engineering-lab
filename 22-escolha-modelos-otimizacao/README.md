# 22-escolha-modelos-otimizacao

## Objetivo

Construir um comparador que escolhe entre modelos de IA usando **qualidade,
custo e latência**, com as contas feitas a partir dos tokens de cada chamada.

O critério de escolha tem duas etapas: descartar os modelos que não atendem aos
requisitos mínimos e, entre os que sobram, ficar com o **menor custo por tarefa
aprovada**.

Os três modelos, os preços e as tarefas são **fictícios**. Não há chamada a
modelo real nem a API, e os resultados não são um benchmark.

## Conceitos

### Custo de tokens

O preço é dado por **milhão** de tokens, com valores diferentes para entrada e
saída. Cada parte é calculada com o próprio preço, e depois as duas são somadas:

```text
custo = tokens de entrada × preço de entrada / 1.000.000
      + tokens de saída   × preço de saída   / 1.000.000
```

Exemplo, a US$ 2 (entrada) e US$ 10 (saída) por milhão: 1500 tokens de entrada
e 400 de saída custam 0,003 + 0,004 = **US$ 0,007**. A saída tem menos tokens,
mas pesa mais.

### Chamada, tentativa e aprovação

| Custo por | O que mede | Cuidado |
|---|---|---|
| **Chamada** | uma requisição ao modelo | uma tarefa pode precisar de várias |
| **Tentativa** | uma tarefa executada por um modelo, somadas as chamadas | inclui as que não deram certo e não diz quantas serviram |
| **Aprovação** | custo total dividido pelas tarefas **aprovadas** | o gasto das reprovadas continua na conta |

Um modelo barato por tentativa pode sair caro por aprovação, porque o gasto das
reprovadas recai sobre as poucas que serviram.

### p50 e p95 pelo nearest rank

- **p50:** metade das tarefas terminou nesse tempo ou antes. Mostra o caso
  típico.
- **p95:** 95% das tarefas terminaram nesse tempo ou antes. Mostra a cauda lenta,
  que o p50 esconde.

O nearest rank devolve sempre **um valor da lista**, sem interpolar: ordena os
valores, calcula a porcentagem da **quantidade** de itens, arredonda para cima e
pega o valor nessa posição. Com 100 tarefas, o p95 é o 95º valor. Com 5, é o 5º,
porque 95% de 5 é 4,75.

### Tópicos vistos só na teoria

Prompt caching, model routing e fallback foram abordados teoricamente. **Não há
implementação deles neste módulo.**

## Construção

**Stack:** TypeScript, Node e `tsx`.

**Dados:** as mesmas 100 tarefas para cada modelo, em `fixtures/tarefas.json`,
com tokens por chamada, latência total e aprovação. Algumas têm várias chamadas,
e algumas latências são muito maiores que as demais.

| Modelo | Entrada/1M | Saída/1M | Tentativas | Chamadas |
|---|---|---|---|---|
| lira | $3.00 | $15.00 | 100 | 118 |
| orion | $0.40 | $1.60 | 100 | 218 |
| vega | $1.00 | $4.00 | 100 | 144 |

**Requisitos mínimos** (`fixtures/modelos.json`), com limites inclusivos:

- **qualidade:** taxa de aprovação de pelo menos **80%**;
- **latência:** p95 de no máximo **9000 ms**.

### As seis funções (implementadas por Wagner)

| TODO | Função | Arquivo | Responsabilidade |
|---|---|---|---|
| 1 | `custoChamada` | `custos.ts` | custo de uma chamada, com entrada e saída separadas |
| 2 | `custoTarefa` | `custos.ts` | soma das chamadas de uma tarefa |
| 3 | `resumirCustos` | `custos.ts` | custo total, custo médio por tentativa e taxa de aprovação |
| 4 | `custoPorAprovacao` | `custos.ts` | custo total dividido pelas aprovadas |
| 5 | `percentil` | `percentil.ts` | nearest rank sobre uma cópia ordenada |
| 6 | `selecionarModelo` | `selecao.ts` | filtra os elegíveis e escolhe o menor custo por aprovação |

O restante foi preparado pelo assistente: tipos, fixtures, leitura
(`leitura.ts`), tabela comparativa (`comparar.ts`) e verificações
(`verificar.ts`).

### Casos extremos

| Situação | Resultado |
|---|---|
| Tarefa sem chamadas | custo 0 |
| Modelo sem tarefas | custo total 0; média, taxa e custo por aprovação `null` |
| Nenhuma aprovada | taxa 0; custo por aprovação `null` |
| Percentil de lista vazia | `null` |
| `p` fora de 0 < p ≤ 100, ou `NaN` | `RangeError`, mesmo com lista vazia |
| Modelo com taxa, p95 ou custo por aprovação `null` | não elegível |
| Nenhum modelo elegível, ou lista vazia | `null` |
| Empate no custo por aprovação | fica o primeiro da lista |

`null` significa que a métrica não existe. Devolver `0` como custo por aprovação
faria um modelo que nunca acerta parecer o mais barato.

## Resultados

Saída do `npm run comparar`. A coluna "Atende" foi acrescentada aqui, a partir
dos requisitos:

| Modelo | Custo total | Custo/tentativa | Aprovação | Custo/aprovação | p50 | p95 | Atende |
|---|---|---|---|---|---|---|---|
| lira | $1.6073 | $0.016073 | 95% | $0.016919 | 3973 ms | 7142 ms | sim |
| orion | $0.4229 | $0.004229 | 58% | $0.007292 | 1683 ms | 12499 ms | não |
| **vega** | $0.6115 | $0.006115 | 87% | **$0.007029** | 3133 ms | 7763 ms | sim |

**Recomendação calculada: `vega`.**

- **`orion`** é o mais barato por tentativa e tem o melhor p50, mas falha nos dois
  requisitos. Também custa mais que o `vega` por aprovação.
- **`lira`** tem a maior aprovação e o menor p95, mas cada tarefa aprovada custa
  cerca de 2,4 vezes a do `vega`.
- **`vega`** atende aos requisitos com o menor custo por aprovação.

### E se os requisitos mudassem?

Com as mesmas métricas, só os limites alterados:

| Aprovação mínima | p95 máximo | Recomendação | Por quê |
|---|---|---|---|
| **80%** | **9000 ms** | **vega** | requisitos do módulo |
| 90% | 9000 ms | lira | `vega` tem 87% |
| 80% | 7500 ms | lira | o p95 do `vega` é 7763 ms |
| 50% | 13000 ms | vega | os três atendem, e ele continua o mais barato por aprovação |
| 80% | 7000 ms | nenhuma | nenhum p95 chega a esse limite |

A recomendação depende dos requisitos, e não só das métricas.

## Aprendizados com erros

### O modelo certo pelo critério errado

Na primeira versão do TODO 6, a seleção comparava **`custoTotal`** em vez de
**`custoPorAprovacao`**. A recomendação já era `vega`, a mesma da versão
correta, porque entre os dois elegíveis ele é o mais barato pelos dois critérios.

Olhando só o resultado final, o código parecia pronto. Dois **casos isolados**
revelaram o erro:

- dois modelos com o mesmo custo total e custos por aprovação diferentes;
- um modelo com custo por aprovação `null`, que deveria ser descartado.

O typecheck também não ajudou, já que os dois campos existem e aceitam a mesma
comparação. **Um resultado correto não comprova que o critério está correto.** É
preciso testar com dados em que o critério certo e o errado dão respostas
diferentes.

### Outros aprendizados

- **Conferir a unidade do preço.** A primeira versão do TODO 1 dividia por mil, e
  o custo saía mil vezes maior.
- **Dividir por zero não gera erro em JavaScript.** Sem aprovações, o custo por
  aprovação resultava em `Infinity`, ou em `NaN` com lista vazia. A condição deve
  testar o divisor (`aprovadas`), e não o tamanho da lista.
- **A posição do percentil vem da quantidade de itens**, e não dos valores. A
  primeira versão multiplicava `p` pelos valores e devolvia `undefined`.
- **A ordem das operações importa em ponto flutuante.** `(28 / 100) * 25` dá
  `7.000000000000001`, e o arredondamento para cima erra a posição. Multiplicar
  antes de dividir evitou o problema. O p50 e o p95 deste módulo não eram
  afetados.

## Execução

No PowerShell 7, a partir da raiz do repositório:

```powershell
cd 22-escolha-modelos-otimizacao
npm install
npm run typecheck
npm run comparar               # tabela dos três modelos e recomendação
npm run verificar              # as 38 verificações
npm run verificar -- 4         # só as de um TODO (1 a 6)
```

Executado com PowerShell 7.7.1 e Node 26.15.1.

### Verificações permanentes

O arquivo `src/verificar.ts` tem **38 verificações**, com valores esperados
literais que não vêm das funções do exercício. Todas passam.

| TODO | Casos | Cobertura |
|---|---|---|
| 1 | 5 | entrada, saída, as duas juntas, outro preço e zero tokens |
| 2 | 3 | uma, três e nenhuma chamada |
| 3 | 3 | uma reprovada, nenhuma aprovada e lista vazia |
| 4 | 4 | uma reprovada, todas aprovadas, nenhuma aprovada e lista vazia |
| 5 | 14 | p50, p95 e p100, repetidos, lista vazia, lista preservada e `p` inválido |
| 6 | 9 | elegibilidade, limites exatos, `null`, empate, nenhum elegível e lista preservada |

Elas testam as funções com dados pequenos. As métricas dos três modelos e a
recomendação final não são conferidas por esse comando.

### Verificações temporárias

Rodaram em scripts fora do repositório e **não fazem parte do módulo**:

- **métricas dos três modelos:** coincidiram com um cálculo independente;
- **`percentil`:** coincidiu com um cálculo exato para todo `p` inteiro de 1 a
  100, em listas de 1 a 200 itens;
- **qualidade das verificações:** cinco erros introduzidos de propósito numa cópia
  com solução de referência foram todos detectados;
- **mudança de requisitos:** a tabela de cenários acima.

## Atribuição

| Parte | Responsável |
|---|---|
| Fixtures, tipos, leitura, comparador e verificações | assistente |
| As seis funções dos TODOs 1–6 | Wagner |
| Comentários e imports finais em `custos.ts`, `percentil.ts` e `selecao.ts` | assistente |
| Execuções e verificações temporárias | assistente |

Durante a construção, Wagner recebeu pistas e exemplos com outros dados. No TODO
6, a pedido dele, o exemplo foi uma função completa e análoga. O problema de
ponto flutuante foi apontado pelo assistente e corrigido por Wagner.

## Limitações

- **Dados simulados:** preços, tokens, latências e aprovações foram montados para
  o exercício, de modo a tornar a comparação interessante. **Os resultados não
  representam benchmarks nem servem para escolher modelos reais.**
- **A aprovação já vem pronta.** O módulo não avalia respostas nem trata dos erros
  dessa avaliação.
- **Amostra pequena:** 100 tarefas e uma tentativa por modelo em cada uma. Não há
  medida da variação entre execuções, e o p95 depende de poucas tarefas lentas.
- **Só o custo de tokens de entrada e saída.** Não há desconto de cache, custo de
  revisão humana nem prejuízo causado por uma resposta errada.
- **Sem investigação.** Ela foi dispensada por decisão pedagógica, considerando a
  abrangência da construção.
