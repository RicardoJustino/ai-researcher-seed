import { VertexAIEmbeddings } from '@langchain/google-vertexai';

/** Dimensão da coluna `documentos.embedding` (vector(768)). */
export const EMBEDDING_DIMENSIONS = 768;

/**
 * Contrato mínimo que o resto do código conhece. O modo DEMO troca a implementação
 * real por um fake determinístico que cumpre esta mesma interface, sem tocar na rede.
 */
export interface ClienteEmbeddings {
  embedDocuments(textos: string[]): Promise<number[][]>;
  embedQuery(texto: string): Promise<number[]>;
}

/** Cria o cliente real, que chama a Vertex AI. Única função que depende de rede/credenciais. */
export function criarClienteEmbeddingsVertex(
  env: NodeJS.ProcessEnv = process.env,
): ClienteEmbeddings {
  return new VertexAIEmbeddings({
    model: env.MODEL_EMBEDDING ?? 'gemini-embedding-001',
    // gemini-embedding-001 devolve 3072 por padrão; a coluna é vector(768).
    dimensions: EMBEDDING_DIMENSIONS,
    location: env.GOOGLE_CLOUD_LOCATION ?? 'us-central1',
  });
}
