import { describe, expect, it } from 'vitest';
import { emLotes, lerDocumentos } from './run.js';

describe('seed', () => {
  it('divide em lotes de no máximo 10', () => {
    const lotes = emLotes(
      Array.from({ length: 25 }, (_, i) => i),
      10,
    );
    expect(lotes.map((l) => l.length)).toEqual([10, 10, 5]);
  });

  it('lê e valida todo o corpus', () => {
    const docs = lerDocumentos();
    expect(docs.length).toBeGreaterThan(0);
    expect(docs[0]?.fetchedAt).toBeInstanceOf(Date);
  });
});
