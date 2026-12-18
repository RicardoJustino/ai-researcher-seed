import type { SearchProvider, SearchResult } from './types.js';

export interface OpcoesResiliencia {
  /** Total de tentativas por chamada, contando a primeira. Default: 3. */
  tentativas?: number;
  /** Espera antes da 2ª tentativa; dobra a cada nova tentativa (500, 1000, 2000…). Default: 500. */
  esperaBaseMs?: number;
  /** Falhas consecutivas (já esgotados os retries) que abrem o circuito. Default: 5. */
  limiarFalhas?: number;
  /** Quanto tempo o circuito fica aberto antes de deixar passar uma chamada de teste. Default: 30 000. */
  resfriamentoMs?: number;
  /** Espera injetável: os testes não esperam os segundos de backoff de verdade. */
  dormir?: (ms: number) => Promise<void>;
  /** Relógio injetável: os testes avançam o tempo para testar o resfriamento. */
  agora?: () => number;
}

/** Lançado na hora, sem chamar o provider, enquanto o circuito está aberto. */
export class CircuitoAbertoError extends Error {
  constructor(readonly tentarNovamenteEmMs: number) {
    super(`Circuito aberto: busca web indisponível, nova tentativa em ${tentarNovamenteEmMs} ms`);
    this.name = 'CircuitoAbertoError';
  }
}

const dormirDeVerdade = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Envolve qualquer SearchProvider com retry (backoff exponencial) e circuit breaker.
 *
 * Circuito: fechado → após `limiarFalhas` chamadas seguidas que falharam mesmo com retries,
 * abre; aberto → falha na hora; passado o resfriamento, a próxima chamada é uma tentativa
 * única de teste: se der certo o circuito fecha, se falhar reabre por mais um resfriamento.
 */
export function comResiliencia(
  provider: SearchProvider,
  {
    tentativas = 3,
    esperaBaseMs = 500,
    limiarFalhas = 5,
    resfriamentoMs = 30_000,
    dormir = dormirDeVerdade,
    agora = Date.now,
  }: OpcoesResiliencia = {},
): SearchProvider {
  let falhasConsecutivas = 0;
  let abertoAte: number | undefined;

  async function comRetry(query: string, maxTentativas: number): Promise<SearchResult[]> {
    for (let tentativa = 1; ; tentativa++) {
      try {
        return await provider.search(query);
      } catch (erro) {
        if (tentativa >= maxTentativas) throw erro;
        await dormir(esperaBaseMs * 2 ** (tentativa - 1));
      }
    }
  }

  return {
    async search(query: string): Promise<SearchResult[]> {
      const meiaAbertura = abertoAte !== undefined && agora() >= abertoAte;
      if (abertoAte !== undefined && !meiaAbertura) {
        throw new CircuitoAbertoError(abertoAte - agora());
      }

      try {
        const resultado = await comRetry(query, meiaAbertura ? 1 : tentativas);
        falhasConsecutivas = 0;
        abertoAte = undefined;
        return resultado;
      } catch (erro) {
        falhasConsecutivas++;
        if (meiaAbertura || falhasConsecutivas >= limiarFalhas) {
          abertoAte = agora() + resfriamentoMs;
        }
        throw erro;
      }
    },
  };
}
