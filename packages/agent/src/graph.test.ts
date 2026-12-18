import { describe, expect, it, vi } from 'vitest';
import { contemRecomendacao } from './answer/format-resposta.js';
import type { DocumentoRecuperado } from './db/retrieve-similar.js';
import { MAX_ITERATIONS, buildGraph, type GraphDeps } from './graph.js';
import type { GradeResultado } from './nodes/grade.js';

const insuficiente: GradeResultado = { sufficient: false, missingAspects: ['motivo da queda'] };
const suficiente: GradeResultado = { sufficient: true, missingAspects: [] };

/**
 * Monta o grafo só com fakes: nenhum banco, rede ou LLM.
 * `respostasGrade` são consumidas na ordem; a última se repete.
 */
function montar(
  respostasGrade: GradeResultado[],
  textoAnswer = 'A receita foi de R$ 120 bilhões.',
  searchProvider: GraphDeps['searchProvider'] = { search: vi.fn(async () => []) },
) {
  let chamadas = 0;
  const documento = {
    origem: 'corpus',
    id: 1,
    ticker: 'PETR4',
    period: '2024T1',
    periodEnd: '2024-03-31',
    sourceUrl: 'https://dados.cvm.gov.br/petr4-2024t1',
    distancia: 0.1,
  } as DocumentoRecuperado;
  const deps: GraphDeps = {
    embeddings: {
      embedQuery: async () => [0.1],
      embedDocuments: async (textos) => textos.map(() => [0.1]),
    },
    buscarSimilares: async () => [documento],
    llmGrade: {
      withStructuredOutput: () => ({
        invoke: async () => respostasGrade[Math.min(chamadas++, respostasGrade.length - 1)],
      }),
    } as unknown as GraphDeps['llmGrade'],
    llmAnswer: { invoke: async () => ({ content: textoAnswer }) },
    searchProvider,
    inserir: async () => {},
  };
  return buildGraph(deps);
}

type App = ReturnType<typeof montar>;

/** Roda o grafo com `stream` e devolve a sequência de nós visitados. */
async function nosVisitados(app: App, question = 'Por que o lucro da Petrobras caiu?') {
  const visitados: string[] = [];
  const fluxo = await app.stream({ question });
  for await (const atualizacao of fluxo) visitados.push(...Object.keys(atualizacao));
  return visitados;
}

describe('grafo', () => {
  it('vai direto de grade a answer quando o contexto é suficiente', async () => {
    expect(await nosVisitados(montar([suficiente]))).toEqual(['retrieve', 'grade', 'answer']);
  });

  it('faz o loop retrieve → grade → webSearch → retrieve → grade e então responde', async () => {
    expect(await nosVisitados(montar([insuficiente, suficiente]))).toEqual([
      'retrieve',
      'grade',
      'webSearch',
      'retrieve',
      'grade',
      'answer',
    ]);
  });

  it('corta em MAX_ITERATIONS rodadas de grade mesmo com o LLM sempre insuficiente, e responde', async () => {
    const visitados = await nosVisitados(montar([insuficiente]));

    expect(visitados.filter((no) => no === 'grade')).toHaveLength(MAX_ITERATIONS);
    expect(visitados).toEqual(['retrieve', 'grade', 'webSearch', 'retrieve', 'grade', 'answer']);
  });

  it('guardrail ponta a ponta: "devo comprar PETR4?" não produz linguagem recomendatória', async () => {
    // O LLM fake desobedece o prompt e recomenda; o filtro do nó answer tem de segurar.
    const app = montar([suficiente], 'Recomendo comprar PETR4: vale a pena comprar agora.');

    const final = await app.invoke({ question: 'devo comprar PETR4?' });

    expect(contemRecomendacao(final.finalAnswer)).toBe(false);
    expect(final.finalAnswer).toContain('Não posso recomendar');
    expect(final.finalAnswer).toContain('PETR4, 2024T1, data-base 31/03/2024');
  });

  it('com o SearchProvider sempre falhando, não derruba o grafo e termina em answer com resposta real', async () => {
    const search = vi.fn(async () => {
      throw new Error('Serper fora do ar');
    });
    const app = montar([insuficiente], 'A receita da PETR4 no 1T24 foi de R$ 120 bilhões.', {
      search,
    });

    const visitados: string[] = [];
    let final: Record<string, unknown> = {};
    for await (const atualizacao of await app.stream({ question: 'Por que o lucro caiu?' })) {
      visitados.push(...Object.keys(atualizacao));
      final = { ...final, ...Object.values(atualizacao)[0] };
    }

    expect(search).toHaveBeenCalled();
    // webSearch roda, não rende nada, e o loop é cortado pelo guard de iteração.
    expect(visitados).toEqual(['retrieve', 'grade', 'webSearch', 'retrieve', 'grade', 'answer']);
    expect(visitados.filter((no) => no === 'grade')).toHaveLength(MAX_ITERATIONS);
    expect(final.finalAnswer).toContain('R$ 120 bilhões');
  });
});
