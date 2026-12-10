import { asc, cosineDistance, getTableColumns, sql } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { documentos, type Documento } from './schema.js';

export const TOP_K_PADRAO = 5;

/** Documento recuperado, sem o vetor, com a distância de cosseno até a consulta (menor = mais próximo). */
export type DocumentoRecuperado = Omit<Documento, 'embedding'> & { distancia: number };

/** Função de busca por similaridade: injetada no nó `retrieve` para permitir fakes nos testes. */
export type BuscarSimilares = (
  embedding: number[],
  topK?: number,
) => Promise<DocumentoRecuperado[]>;

/** Busca os `topK` documentos mais próximos do embedding, usando a distância de cosseno (`<=>`). */
export async function retrieveSimilar(
  db: NodePgDatabase,
  embedding: number[],
  topK: number = TOP_K_PADRAO,
): Promise<DocumentoRecuperado[]> {
  const colunas: Record<string, unknown> = getTableColumns(documentos);
  delete colunas.embedding;
  const distancia = cosineDistance(documentos.embedding, embedding);

  return db
    .select({
      ...(colunas as Omit<ReturnType<typeof getTableColumns<typeof documentos>>, 'embedding'>),
      distancia: sql<number>`${distancia}`.mapWith(Number),
    })
    .from(documentos)
    .orderBy(asc(distancia))
    .limit(topK);
}

/** Liga a busca a um banco, produzindo a função que o nó recebe. */
export function criarBuscarSimilares(db: NodePgDatabase): BuscarSimilares {
  return (embedding, topK) => retrieveSimilar(db, embedding, topK);
}
