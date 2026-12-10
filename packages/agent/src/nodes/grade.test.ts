import { describe, expect, it, vi } from 'vitest';
import type { DocumentoRecuperado } from '../db/retrieve-similar.js';
import { criarGrade, type ClienteLlm, type GradeResultado } from './grade.js';

const doc = {
  id: 1,
  ticker: 'PETR4',
  companyName: 'Petrobras',
  period: '2024T1',
  paragraph: 'Receita líquida de R$ 120 bilhões.',
  distancia: 0.1,
} as DocumentoRecuperado;

function llmFake(resposta: unknown) {
  const invoke = vi.fn<(prompt: string) => Promise<unknown>>(async () => resposta);
  const withStructuredOutput = vi.fn(() => ({ invoke }));
  return { llm: { withStructuredOutput } as unknown as ClienteLlm, invoke, withStructuredOutput };
}

describe('nó grade', () => {
  it('retorna sufficient=true quando o LLM considera o contexto suficiente', async () => {
    const esperado: GradeResultado = { sufficient: true, missingAspects: [] };
    const { llm, invoke, withStructuredOutput } = llmFake(esperado);

    const r = await criarGrade({ llm })({
      question: 'Qual a receita da Petrobras no 1T24?',
      documents: [doc],
    });

    expect(r).toEqual(esperado);
    expect(withStructuredOutput).toHaveBeenCalledOnce();
    const prompt = invoke.mock.calls[0]![0];
    expect(prompt).toContain('Qual a receita da Petrobras no 1T24?');
    expect(prompt).toContain('Receita líquida de R$ 120 bilhões.');
  });

  it('retorna os aspectos faltantes quando insuficiente', async () => {
    const esperado = { sufficient: false, missingAspects: ['motivo da queda do lucro'] };
    const { llm } = llmFake(esperado);

    const r = await criarGrade({ llm })({ question: 'Por que o lucro caiu?', documents: [doc] });

    expect(r).toEqual(esperado);
  });

  it('o prompt instrui a tratar perguntas qualitativas como insuficientes', async () => {
    const { llm, invoke } = llmFake({ sufficient: false, missingAspects: ['guidance'] });
    await criarGrade({ llm })({ question: 'Qual o guidance da Petrobras?', documents: [doc] });
    const prompt = invoke.mock.calls[0]![0];
    for (const termo of [
      'motivo',
      'notícias',
      'fatos relevantes',
      'guidance',
      'previsão de preço',
    ]) {
      expect(prompt).toContain(termo);
    }
    expect(prompt).toContain('SEMPRE insuficientes');
  });

  it('indica no prompt quando não há documentos', async () => {
    const { llm, invoke } = llmFake({ sufficient: false, missingAspects: ['dados'] });
    await criarGrade({ llm })({ question: 'Receita da VALE3?', documents: [] });
    expect(invoke.mock.calls[0]![0]).toContain('nenhum documento recuperado');
  });

  it('rejeita saída que não obedece ao schema', async () => {
    const { llm } = llmFake({ sufficient: 'sim' });
    await expect(criarGrade({ llm })({ question: 'x?', documents: [] })).rejects.toThrow();
  });

  it('lança erro quando a pergunta é vazia, sem chamar o LLM', async () => {
    const { llm, invoke } = llmFake({ sufficient: true, missingAspects: [] });
    await expect(criarGrade({ llm })({ question: '  ', documents: [] })).rejects.toThrow(
      /pergunta está vazia/,
    );
    expect(invoke).not.toHaveBeenCalled();
  });
});
