import { describe, expect, it, vi } from 'vitest';
import { CircuitoAbertoError, comResiliencia } from './resilience.js';
import type { SearchProvider, SearchResult } from './types.js';

const OK: SearchResult[] = [{ title: 't', snippet: 's', url: 'https://a.com' }];

/** Provider que falha `falhas` vezes e depois responde OK. */
function providerQueFalha(falhas: number) {
  const search = vi.fn<SearchProvider['search']>();
  for (let i = 0; i < falhas; i++) search.mockRejectedValueOnce(new Error(`falha ${i + 1}`));
  search.mockResolvedValue(OK);
  return { search };
}

function ambiente() {
  let agora = 0;
  const esperas: number[] = [];
  return {
    dormir: async (ms: number) => {
      esperas.push(ms);
    },
    agora: () => agora,
    avancar: (ms: number) => {
      agora += ms;
    },
    esperas,
  };
}

describe('retry com backoff exponencial', () => {
  it('não espera nada quando a primeira tentativa funciona', async () => {
    const amb = ambiente();
    const provider = providerQueFalha(0);
    expect(await comResiliencia(provider, amb).search('q')).toEqual(OK);
    expect(provider.search).toHaveBeenCalledTimes(1);
    expect(amb.esperas).toEqual([]);
  });

  it('tenta de novo com espera dobrando: 500, 1000', async () => {
    const amb = ambiente();
    const provider = providerQueFalha(2);
    expect(await comResiliencia(provider, amb).search('q')).toEqual(OK);
    expect(provider.search).toHaveBeenCalledTimes(3);
    expect(amb.esperas).toEqual([500, 1000]);
  });

  it('esgotadas as tentativas, propaga o último erro', async () => {
    const amb = ambiente();
    const provider = providerQueFalha(10);
    await expect(comResiliencia(provider, amb).search('q')).rejects.toThrow('falha 3');
    expect(provider.search).toHaveBeenCalledTimes(3);
    expect(amb.esperas).toEqual([500, 1000]);
  });

  it('respeita tentativas e esperaBaseMs configurados', async () => {
    const amb = ambiente();
    const provider = providerQueFalha(10);
    await expect(
      comResiliencia(provider, { ...amb, tentativas: 4, esperaBaseMs: 100 }).search('q'),
    ).rejects.toThrow('falha 4');
    expect(amb.esperas).toEqual([100, 200, 400]);
  });
});

describe('circuit breaker', () => {
  const opcoes = { tentativas: 1, limiarFalhas: 3, resfriamentoMs: 30_000 };

  it('abre após falhas consecutivas e passa a falhar na hora, sem chamar o provider', async () => {
    const amb = ambiente();
    const provider = providerQueFalha(100);
    const protegido = comResiliencia(provider, { ...amb, ...opcoes });

    for (let i = 0; i < 3; i++) await expect(protegido.search('q')).rejects.toThrow('falha');
    expect(provider.search).toHaveBeenCalledTimes(3);

    await expect(protegido.search('q')).rejects.toBeInstanceOf(CircuitoAbertoError);
    await expect(protegido.search('q')).rejects.toBeInstanceOf(CircuitoAbertoError);
    expect(provider.search).toHaveBeenCalledTimes(3);
  });

  it('uma chamada que dá certo zera a contagem de falhas', async () => {
    const amb = ambiente();
    const search = vi.fn<SearchProvider['search']>();
    search
      .mockRejectedValueOnce(new Error('a'))
      .mockRejectedValueOnce(new Error('b'))
      .mockResolvedValueOnce(OK)
      .mockRejectedValueOnce(new Error('c'))
      .mockRejectedValueOnce(new Error('d'))
      .mockResolvedValue(OK);
    const protegido = comResiliencia({ search }, { ...amb, ...opcoes });

    await expect(protegido.search('q')).rejects.toThrow('a');
    await expect(protegido.search('q')).rejects.toThrow('b');
    await protegido.search('q');
    await expect(protegido.search('q')).rejects.toThrow('c');
    await expect(protegido.search('q')).rejects.toThrow('d');
    // 2 falhas desde o último sucesso: abaixo do limiar de 3, circuito segue fechado.
    expect(await protegido.search('q')).toEqual(OK);
  });

  it('só conta a chamada como falha depois de esgotar os retries', async () => {
    const amb = ambiente();
    const provider = providerQueFalha(100);
    const protegido = comResiliencia(provider, { ...amb, tentativas: 3, limiarFalhas: 2 });

    await expect(protegido.search('q')).rejects.toThrow();
    expect(provider.search).toHaveBeenCalledTimes(3);
    await expect(protegido.search('q')).rejects.toThrow();
    expect(provider.search).toHaveBeenCalledTimes(6);
    await expect(protegido.search('q')).rejects.toBeInstanceOf(CircuitoAbertoError);
  });

  it('depois do resfriamento, uma chamada de teste bem-sucedida fecha o circuito', async () => {
    const amb = ambiente();
    const provider = providerQueFalha(3);
    const protegido = comResiliencia(provider, { ...amb, ...opcoes });
    for (let i = 0; i < 3; i++) await expect(protegido.search('q')).rejects.toThrow();

    amb.avancar(29_999);
    await expect(protegido.search('q')).rejects.toBeInstanceOf(CircuitoAbertoError);

    amb.avancar(1);
    expect(await protegido.search('q')).toEqual(OK);
    expect(await protegido.search('q')).toEqual(OK);
    expect(provider.search).toHaveBeenCalledTimes(5);
  });

  it('se a chamada de teste falhar, reabre por mais um resfriamento (sem retry)', async () => {
    const amb = ambiente();
    const provider = providerQueFalha(100);
    const protegido = comResiliencia(provider, { ...amb, ...opcoes, tentativas: 3 });
    for (let i = 0; i < 3; i++) await expect(protegido.search('q')).rejects.toThrow();
    const chamadasAntes = provider.search.mock.calls.length;

    amb.avancar(30_000);
    await expect(protegido.search('q')).rejects.toThrow('falha');
    expect(provider.search.mock.calls.length).toBe(chamadasAntes + 1);

    await expect(protegido.search('q')).rejects.toBeInstanceOf(CircuitoAbertoError);
    amb.avancar(30_000);
    await expect(protegido.search('q')).rejects.toThrow('falha');
    expect(provider.search.mock.calls.length).toBe(chamadasAntes + 2);
  });

  it('o erro de circuito aberto informa quanto falta', async () => {
    const amb = ambiente();
    const protegido = comResiliencia(providerQueFalha(100), { ...amb, ...opcoes });
    for (let i = 0; i < 3; i++) await expect(protegido.search('q')).rejects.toThrow();
    amb.avancar(10_000);
    await expect(protegido.search('q')).rejects.toMatchObject({ tentarNovamenteEmMs: 20_000 });
  });
});
