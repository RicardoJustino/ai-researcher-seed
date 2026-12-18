import type { SearchResult } from '../search/types.js';

/**
 * Fixtures do modo DEMO: o que o Serper e as páginas devolveriam, congelado.
 *
 * ATENÇÃO: o texto das páginas é fictício, escrito só para a demonstração do fallback.
 * Não contém números nem fatos reais sobre as empresas — não cite como fonte.
 */

export interface FixtureEmpresa {
  /** Trechos (sem acento, minúsculos) que, se aparecerem na query, ativam esta fixture. */
  termos: string[];
  resultados: SearchResult[];
}

const AVISO =
  'Conteúdo de demonstração (fixture do modo DEMO), sem valor informativo real sobre a empresa.';

export const FIXTURES_EMPRESAS: FixtureEmpresa[] = [
  {
    // B01, B02 — Vale
    termos: ['vale'],
    resultados: [
      {
        title: 'Vale: análise do resultado trimestral (demo)',
        snippet: 'Comentário qualitativo sobre o desempenho da Vale no trimestre.',
        url: 'https://demo.fixture.invalid/vale/resultado-trimestral',
      },
      {
        title: 'Vale: perspectivas de produção de minério de ferro (demo)',
        snippet: 'Visão geral das perspectivas de produção e de preços do minério.',
        url: 'https://demo.fixture.invalid/vale/producao-minerio',
      },
    ],
  },
  {
    // B03 — Petrobras
    termos: ['petr', 'petrobras'],
    resultados: [
      {
        title: 'Petrobras: fatos relevantes recentes (demo)',
        snippet: 'Resumo dos comunicados ao mercado divulgados pela Petrobras.',
        url: 'https://demo.fixture.invalid/petrobras/fatos-relevantes',
      },
      {
        title: 'Petrobras: cobertura do mercado (demo)',
        snippet: 'Como o mercado acompanha os anúncios da companhia.',
        url: 'https://demo.fixture.invalid/petrobras/cobertura-mercado',
      },
    ],
  },
  {
    // B05 — Klabin
    termos: ['klbn', 'klabin'],
    resultados: [
      {
        title: 'Klabin: o que explica o resultado do trimestre (demo)',
        snippet: 'Fatores que costumam pesar no resultado de uma empresa de papel e celulose.',
        url: 'https://demo.fixture.invalid/klabin/resultado-trimestre',
      },
    ],
  },
];

export const FIXTURE_GENERICA: SearchResult[] = [
  {
    title: 'Resultado genérico de demonstração',
    snippet: 'Nenhuma fixture específica para esta pergunta.',
    url: 'https://demo.fixture.invalid/generico',
  },
];

/** HTML por URL. Parágrafos longos o bastante para o chunker gerar ao menos um chunk. */
export const PAGINAS: Record<string, string> = {
  'https://demo.fixture.invalid/vale/resultado-trimestral': pagina(
    'Vale: análise do resultado trimestral',
    'A variação da receita de uma mineradora entre dois trimestres costuma refletir três fatores: o volume embarcado, o preço de referência do minério de ferro e o câmbio. Esta página de demonstração descreve esse raciocínio em termos gerais, sem apresentar números reais da Vale.',
  ),
  'https://demo.fixture.invalid/vale/producao-minerio': pagina(
    'Vale: perspectivas de produção',
    'Empresas de mineração divulgam metas de produção anuais, chamadas de guidance, e as revisam ao longo do ano conforme o desempenho das minas e a demanda. Esta página de demonstração não traz o guidance real da Vale; serve apenas para exercitar o fallback de busca web.',
  ),
  'https://demo.fixture.invalid/petrobras/fatos-relevantes': pagina(
    'Petrobras: fatos relevantes',
    'Fatos relevantes são comunicados obrigatórios ao mercado sobre eventos que podem afetar o preço dos valores mobiliários da companhia. Esta página de demonstração não relata nenhum fato relevante real da Petrobras.',
  ),
  'https://demo.fixture.invalid/petrobras/cobertura-mercado': pagina(
    'Petrobras: cobertura do mercado',
    'Analistas e veículos de imprensa acompanham os comunicados das companhias abertas e comentam seus efeitos. Este texto é uma fixture de demonstração e não reproduz nenhuma notícia real sobre a Petrobras.',
  ),
  'https://demo.fixture.invalid/klabin/resultado-trimestre': pagina(
    'Klabin: resultado do trimestre',
    'O resultado líquido de empresas de papel e celulose é sensível ao preço da celulose, ao câmbio, ao custo de insumos e a eventos não recorrentes, como baixas contábeis e variação cambial sobre a dívida. Esta página de demonstração não informa a causa real do resultado da Klabin.',
  ),
  'https://demo.fixture.invalid/generico': pagina(
    'Página genérica de demonstração',
    'Esta é a página genérica do modo DEMO, devolvida quando a pergunta não casa com nenhuma fixture cadastrada ou quando a URL pedida não existe nas fixtures.',
  ),
};

function pagina(titulo: string, corpo: string): string {
  return `<html><head><title>${titulo}</title></head><body><h1>${titulo}</h1><p>${corpo}</p><p>${AVISO}</p></body></html>`;
}
