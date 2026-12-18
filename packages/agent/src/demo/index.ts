import { criarSearchProvider } from '../search/index.js';
import type { SearchProvider } from '../search/types.js';
import { criarFetchDemo, criarSearchProviderDemo } from './search-demo.js';

/**
 * Único lugar que decide o modo DEMO para a busca web. As implementações reais
 * (Serper, Google, `fetch`) não sabem que ele existe: o raiz da aplicação só pergunta aqui
 * qual dependência usar. grade, answer e embeddings não passam por aqui — seguem na Vertex AI.
 */
export function modoDemoAtivo(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.DEMO?.trim().toLowerCase() === 'true';
}

/** Dependência `searchProvider` do `criarWebSearch`. */
export function escolherSearchProvider(env: NodeJS.ProcessEnv = process.env): SearchProvider {
  return modoDemoAtivo(env) ? criarSearchProviderDemo() : criarSearchProvider(env);
}

/** Dependência `fetchFn` do `criarWebSearch` (download das páginas). */
export function escolherFetch(env: NodeJS.ProcessEnv = process.env): typeof fetch {
  return modoDemoAtivo(env) ? criarFetchDemo() : fetch;
}
