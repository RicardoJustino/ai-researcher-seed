import { describe, expect, it } from 'vitest';
import { escolherFetch, escolherSearchProvider, modoDemoAtivo } from './index.js';
import { criarFetchDemo, criarSearchProviderDemo } from './search-demo.js';
import { criarWebSearch } from '../nodes/web-search.js';
import type { NovoDocumentoWeb } from '../db/schema.js';

const DEMO = { DEMO: 'true' } as NodeJS.ProcessEnv;

describe('SearchProvider demo', () => {
  const provider = criarSearchProviderDemo();

  it.each([
    ['Por que a receita da Vale caiu do 4T25 para o 1T26?', 'vale'],
    ['Houve algum fato relevante recente envolvendo a Petrobras?', 'petrobras'],
    ['Como foi PETR4 hoje?', 'petrobras'],
    ['O que motivou o prejuízo da Klabin no 1T26?', 'klabin'],
    ['KLBN11 resultado', 'klabin'],
  ])('"%s" casa com a fixture de %s', async (query, esperado) => {
    const resultados = await provider.search(query);
    expect(resultados.length).toBeGreaterThan(0);
    expect(resultados.every((r) => r.url.includes(`/${esperado}/`))).toBe(true);
  });

  it('pergunta sem fixture cai na genérica, sem lançar', async () => {
    const resultados = await provider.search('Qual a posição de mercado da Totvs?');
    expect(resultados).toHaveLength(1);
    expect(resultados[0]!.url).toContain('/generico');
  });
});

describe('fetch demo', () => {
  const fetchDemo = criarFetchDemo();

  it('devolve o HTML da fixture para cada URL de resultado', async () => {
    const resultados = await criarSearchProviderDemo().search('Vale');
    for (const r of resultados) {
      const resposta = await fetchDemo(r.url);
      expect(resposta.ok).toBe(true);
      expect(await resposta.text()).toContain('<h1>');
    }
  });

  it('URL desconhecida devolve a página genérica, sem lançar', async () => {
    const resposta = await fetchDemo('https://qualquer.coisa/nao-existe');
    expect(resposta.status).toBe(200);
    expect(await resposta.text()).toContain('genérica');
  });
});

describe('seleção por DEMO', () => {
  it('só DEMO=true liga o modo demo', () => {
    expect(modoDemoAtivo(DEMO)).toBe(true);
    expect(modoDemoAtivo({ DEMO: 'false' } as NodeJS.ProcessEnv)).toBe(false);
    expect(modoDemoAtivo({} as NodeJS.ProcessEnv)).toBe(false);
  });

  it('com DEMO=true não exige SERPER_API_KEY e não usa o fetch real', async () => {
    const provider = escolherSearchProvider(DEMO);
    expect((await provider.search('Vale')).length).toBeGreaterThan(0);
    expect(escolherFetch(DEMO)).not.toBe(fetch);
  });

  it('sem DEMO usa os reais: Serper sem chave lança e o fetch é o global', () => {
    const sem = {} as NodeJS.ProcessEnv;
    expect(() => escolherSearchProvider(sem)).toThrow('SERPER_API_KEY');
    expect(escolherFetch(sem)).toBe(fetch);
  });
});

describe('integração com criarWebSearch', () => {
  it('grava chunks da fixture sem tocar a rede', async () => {
    const gravados: NovoDocumentoWeb[] = [];
    const webSearch = criarWebSearch({
      searchProvider: escolherSearchProvider(DEMO),
      fetchFn: escolherFetch(DEMO),
      embeddings: {
        embedDocuments: async (textos) => textos.map(() => [0]),
      },
      inserir: async (docs) => {
        gravados.push(...docs);
      },
    });
    await webSearch({ question: 'O que motivou o prejuízo da Klabin?', missingAspects: [] });
    expect(gravados.length).toBeGreaterThan(0);
    expect(gravados[0]!.sourceUrl).toContain('demo.fixture.invalid/klabin');
  });
});
