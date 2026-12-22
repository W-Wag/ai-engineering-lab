# 21.1-concorrencia-leases

## Objetivo

- **Construção:** processar uma fila em memória com um limite de tarefas
  simultâneas, usando só Promises (`Set`, `Promise.race` e `Promise.all`).
- **Investigação:** usar **reservas temporárias (leases)** no SQLite para
  recuperar tarefas abandonadas e recusar finalizações de quem já perdeu a
  reserva.

Este módulo complementa o
[21-concorrencia-filas-limites](../21-concorrencia-filas-limites/README.md),
preservado como referência. Lá, o limite usa um semáforo, e uma tarefa cujo
executor cai depois da aquisição fica presa em `processando`. Aqui, a construção
mostra outra forma de limitar a concorrência, e a investigação trata essa
tarefa presa.

Não há modelo real, API nem infraestrutura externa. As tarefas são fictícias.

## Construção: concorrência com Promises

**Stack:** TypeScript, Node 24 e `tsx`. São 10 tarefas simuladas por timers, com
durações diferentes. A `t-01` é a mais longa (600 ms).

### Implementação (Wagner, em `fila.ts`)

`processarFila` usa um controlador central: um único laço inicia as tarefas e
espera quando não há vaga.

| Peça | Papel |
|---|---|
| Cursor (`proximo`) | aponta para a próxima pendente e avança sem modificar a lista recebida |
| `Set` de promises | guarda as tarefas em andamento; cada uma se remove ao concluir, e `size` é o número de vagas ocupadas |
| `Promise.race` | com as vagas ocupadas, espera **uma** tarefa terminar |
| `Map` de resultados | associa cada resultado ao ID, porque a ordem de término não é a de início |
| `Promise.all` | sem mais pendentes, aguarda as tarefas ainda em andamento |

Um limite que não seja inteiro positivo é rejeitado com `RangeError` antes de
qualquer início.

### Reposição dinâmica e lotes fixos

- **Lotes fixos:** com limite 3, a `t-04` só começaria depois que `t-01`, `t-02`
  e `t-03` terminassem. A tarefa mais lenta deixaria duas vagas ociosas.
- **Reposição dinâmica (este módulo):** cada término libera uma vaga, ocupada
  pela próxima pendente. Numa execução com limite 3, a `t-04` começou logo após
  o término da `t-02`, e as tarefas até a `t-09` começaram com a `t-01` ainda
  ativa.

### Verificações

| Verificação | Resultado |
|---|---|
| Limites 1, 3, 10 e 20 | picos de 1, 3, 10 e 10 tarefas ativas (só há 10 tarefas) |
| Conclusão | em cada limite, 10 tarefas concluídas, sem duplicações e com o resultado no ID certo |
| Fila vazia | 0 concluídas, sem erro |
| Limites inválidos (`0`, `-1`, `1.5`, `NaN`, `Infinity`) | rejeitados, sem iniciar tarefas |
| Entradas | lista original preservada |
| Reposição de vagas | com términos acionados manualmente, sem depender de tempo, cada término liberou um único início enquanto havia pendentes; a função só retornou depois da `t-01` |

### Limitação observada: falhas

Uma rejeição pode interromper o consumo das tarefas pendentes e impedir o
retorno dos resultados parciais. Num teste com limite 3 em que a `t-02`
falhava, `processarFila` rejeitou, só `t-01` a `t-04` chegaram a iniciar e
nenhum resumo foi devolvido. As tarefas já iniciadas não são canceladas.

## Investigação: reservas temporárias (leases)

### Conceitos

- **Identificador da tarefa:** diz **qual** é o trabalho e não muda.
- **Identificador da reserva:** diz **qual aquisição** está vigente. Cada
  aquisição gera um novo `randomUUID()`, mesmo quando o worker é o mesmo.
- **Validade:** a reserva é válida enquanto `agora < expiraEm`. Em
  `agora = expiraEm`, ela já expirou.

### Implementação (Wagner, em `reservas.ts`)

**`adquirir`** usa um único `UPDATE ... RETURNING`. Ele seleciona uma tarefa
`pendente`, ou `processando` com `expira_em <= agora`, e grava a nova reserva, o
worker e o prazo. Tarefas concluídas ou com reserva válida ficam de fora. Sem
tarefa disponível, devolve `null`.

**`finalizar`** verifica e atualiza na mesma instrução SQL:

```sql
UPDATE tarefas
SET estado = 'concluida', resultado = ?
WHERE id = ?
  AND reserva_id = ?
  AND estado = 'processando'
  AND expira_em > ?
```

- **Atomicidade:** com um `SELECT` seguido de um `UPDATE` sem essas condições,
  outro worker poderia assumir a tarefa entre os dois.
- **Prazo:** vale o `expira_em` gravado no banco, não o do objeto que o worker
  guarda.
- **Retorno:** `true` só quando uma linha foi alterada. Uma finalização recusada
  altera zero linhas e não gera erro.

### Cenário principal

Reserva de 1000 ms, uma tarefa e tempo simulado, em milissegundos:

| t | Ação | Resultado | Banco depois |
|---|---|---|---|
| 0 | A tenta adquirir | recebe R1 | `processando`, R1 |
| 500 | B tenta adquirir | não recebe: R1 ainda é válida | inalterado |
| 1200 | B tenta adquirir | recebe R2: R1 expirou | `processando`, R2 |
| 1300 | A tenta finalizar com R1 | **recusado** | inalterado: a reserva de B continua |
| 1500 | B finaliza com R2 | **aceito** | `concluida`, resultado de B |
| 1600 | B repete a finalização | recusado | inalterado |
| 5000 | A tenta adquirir | não recebe: tarefa concluída | inalterado |

Houve uma única finalização aceita.

### Testes de fronteira

Reserva adquirida por A em `t=0`, com `expiraEm = 1000`. Cada linha foi testada
em cenários separados:

| Operação | t=999 (reserva válida) | t=1000 (reserva expirada) |
|---|---|---|
| B tenta adquirir | não recebe | recebe R2 |
| A tenta finalizar com R1 | aceito | recusado, mesmo sem outro worker ter assumido |

## Aprendizados

- **Expirar uma reserva não interrompe o worker anterior.** Ele pode continuar
  trabalhando sem saber que perdeu a tarefa. A expiração só permite que outro a
  assuma.
- **Uma reserva expirada perde o direito de finalizar** mesmo quando outro worker
  ainda não assumiu a tarefa.
- **A identidade da reserva protege contra finalizações antigas.** Só o ID da
  tarefa não distinguiria R1 de R2, nem o ID do worker, se o mesmo worker
  adquirisse a tarefa de novo.
- **`WHERE` define as condições de origem, e `SET` define o destino.** Nas
  primeiras versões, os estados estavam trocados em `adquirir` e iguais em
  `finalizar`.
- **O TypeScript não detecta necessariamente erros na lógica SQL.** O typecheck
  passou com estados trocados, uma coluna inexistente e o ID do worker no lugar
  do ID da tarefa. Foram a execução e a revisão do código que revelaram os erros.

## Execução

No PowerShell 7, a partir da raiz do repositório:

```powershell
cd 21.1-concorrencia-leases
npm install
npm run typecheck
npm run executar               # construção, limite 3
npm run executar -- 10         # construção, outro limite
npm run investigar             # investigação: quatro cenários
```

- **`executar`:** imprime a sequência de inícios e términos, o pico de tarefas
  ativas e os resultados por ID.
- **`investigar`:** usa um banco temporário novo por cenário e imprime cada
  tentativa, a resposta e se o banco mudou.

### Evidências

| Cenário do `investigar` | Finalizações aceitas |
|---|---|
| 1. A demora, B assume, A volta | 1 (de B) |
| 2. Aquisição em `t=999` e `t=1000` | 0 (só há aquisições) |
| 3. Finalização em `t=999` | 1 (de A) |
| 4. Finalização em `t=1000`; depois, B adquire | 0 (A é recusado) |

Também passaram **17 casos isolados**:

- **7 de `adquirir`:** retorno igual ao gravado, bloqueio por reserva válida,
  recuperação após a expiração, identidade nova para o mesmo worker, tarefa
  concluída, uma tarefa por aquisição e banco vazio.
- **10 de `finalizar`:** reserva válida, limite exato, reserva antiga de outro
  worker e do mesmo worker, prazo lido do banco, repetição, tarefa errada, demais
  tarefas intactas, estado diferente de `processando` e tarefa concluída que não
  volta.

Os casos isolados e as verificações da construção além do `executar` rodaram em
**scripts temporários**, fora do repositório. Eles não constituem uma suíte
permanente, e o módulo não tem `npm test`.

## Atribuição

| Parte | Responsável |
|---|---|
| Tipos, tarefas, simulador, instrumentação e executor da construção | assistente |
| Banco, relógio simulado, workers e cenários da investigação | assistente |
| `processarFila`, em `fila.ts` | Wagner |
| `adquirir` e `finalizar`, em `reservas.ts` | Wagner |
| Organização dos comentários e pequenos ajustes de texto e nomes nesses dois arquivos | assistente |
| Execuções e scripts temporários de verificação | assistente |

## Limitações

- **Concorrência assíncrona local:** as tarefas da construção são timers num só
  processo. Não há demonstração de paralelismo de CPU.
- **Workers simulados:** ficam no mesmo processo, com conexões próprias, chamadas
  sequenciais e relógio controlado.
- **Sem disputa entre processos:** este módulo não investiga acessos simultâneos.
  A atomicidade se apoia em cada operação ser uma única instrução SQL.
- **A proteção cobre a finalização no SQLite.** Efeitos externos, como um e-mail
  ou uma cobrança, ainda podem ocorrer duas vezes e exigem mecanismos próprios de
  idempotência (veja o [10-idempotencia](../10-idempotencia/README.md)).
- **Sem heartbeat, renovação automática ou fila distribuída.** Um trabalho mais
  longo que a reserva perde o direito de finalizar.
