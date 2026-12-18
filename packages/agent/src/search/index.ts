import { makeGoogleCustomSearchProvider } from './google-custom-search.js';
import { makeSerperProvider } from './serper.js';
import { comResiliencia, type OpcoesResiliencia } from './resilience.js';
import type { SearchProvider } from './types.js';

export type { SearchProvider, SearchResult } from './types.js';
export { makeSerperProvider } from './serper.js';
export { comResiliencia, CircuitoAbertoError, type OpcoesResiliencia } from './resilience.js';
export { makeGoogleCustomSearchProvider } from './google-custom-search.js';

function exigir(env: NodeJS.ProcessEnv, nome: string, provider: string): string {
  const valor = env[nome]?.trim();
  if (!valor) {
    throw new Error(`SEARCH_PROVIDER=${provider} exige a variável de ambiente ${nome}`);
  }
  return valor;
}

/** Serper e Google saem sempre envolvidos por retry + circuit breaker. */
export function criarSearchProvider(
  env: NodeJS.ProcessEnv = process.env,
  resiliencia: OpcoesResiliencia = {},
): SearchProvider {
  return comResiliencia(criarProviderBruto(env), resiliencia);
}

function criarProviderBruto(env: NodeJS.ProcessEnv): SearchProvider {
  const provider = env.SEARCH_PROVIDER?.trim() || 'serper';
  switch (provider) {
    case 'serper':
      return makeSerperProvider(exigir(env, 'SERPER_API_KEY', provider));
    case 'google':
      return makeGoogleCustomSearchProvider(
        exigir(env, 'GOOGLE_API_KEY', provider),
        exigir(env, 'GOOGLE_CX', provider),
      );
    default:
      throw new Error(`SEARCH_PROVIDER desconhecido: "${provider}". Use "serper" ou "google".`);
  }
}
