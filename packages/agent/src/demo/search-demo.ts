import type { SearchProvider, SearchResult } from '../search/types.js';
import { FIXTURE_GENERICA, FIXTURES_EMPRESAS, PAGINAS } from './fixtures-web.js';

/** Minúsculas e sem acento, para "Petrobrás" e "petrobras" casarem do mesmo jeito. */
function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

/** SearchProvider fake: casa por substring (ticker ou nome) na query; sem match, fixture genérica. */
export function criarSearchProviderDemo(): SearchProvider {
  return {
    async search(query: string): Promise<SearchResult[]> {
      const alvo = normalizar(query);
      const fixture = FIXTURES_EMPRESAS.find((f) => f.termos.some((termo) => alvo.includes(termo)));
      return fixture ? fixture.resultados : FIXTURE_GENERICA;
    },
  };
}

/** `fetch` fake: devolve o HTML da fixture; URL desconhecida cai na página genérica, nunca lança. */
export function criarFetchDemo(): typeof fetch {
  return async (entrada) => {
    const url =
      typeof entrada === 'string' ? entrada : entrada instanceof URL ? entrada.href : entrada.url;
    const html = PAGINAS[url] ?? PAGINAS['https://demo.fixture.invalid/generico']!;
    return new Response(html, { status: 200, headers: { 'Content-Type': 'text/html' } });
  };
}
