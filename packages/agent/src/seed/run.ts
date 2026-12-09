import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { sql } from 'drizzle-orm';
import pg from 'pg';
import { documentos } from '../db/schema.js';
import { criarClienteEmbeddingsVertex, type ClienteEmbeddings } from '../embeddings/client.js';
import { arquivoSchema, type DocumentoCorpus } from './documento-schema.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DOCUMENTOS_DIR = path.join(HERE, '../../../corpus/data/documentos');
export const TAMANHO_LOTE = 10;

export function lerDocumentos(dir: string = DOCUMENTOS_DIR): DocumentoCorpus[] {
  const arquivos = readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .sort();
  return arquivos.flatMap((arquivo) => {
    const bruto: unknown = JSON.parse(readFileSync(path.join(dir, arquivo), 'utf8'));
    const resultado = arquivoSchema.safeParse(bruto);
    if (!resultado.success) {
      throw new Error(`${arquivo} inválido:\n${resultado.error.message}`);
    }
    return resultado.data;
  });
}

export function emLotes<T>(itens: T[], tamanho: number): T[][] {
  const lotes: T[][] = [];
  for (let i = 0; i < itens.length; i += tamanho) lotes.push(itens.slice(i, i + tamanho));
  return lotes;
}

/** Insere ou atualiza por (ticker, period): rodar de novo não duplica. */
export async function semear(
  db: NodePgDatabase,
  embeddings: ClienteEmbeddings,
  docs: DocumentoCorpus[],
): Promise<number> {
  const lotes = emLotes(docs, TAMANHO_LOTE);
  let total = 0;

  for (const [i, lote] of lotes.entries()) {
    const vetores = await embeddings.embedDocuments(lote.map((d) => d.paragraph));
    if (vetores.length !== lote.length) {
      throw new Error(`Lote ${i + 1}: ${lote.length} textos, mas ${vetores.length} embeddings`);
    }

    const linhas = lote.map((d, j) => ({
      ...d,
      receitaMesmoTrimestreAnoAnterior: d.receitaMesmoTrimestreAnoAnterior ?? null,
      embedding: vetores[j],
    }));

    await db
      .insert(documentos)
      .values(linhas)
      .onConflictDoUpdate({
        target: [documentos.ticker, documentos.period],
        set: {
          companyName: sql`excluded.company_name`,
          setor: sql`excluded.setor`,
          periodEnd: sql`excluded.period_end`,
          receitaLiquida: sql`excluded.receita_liquida`,
          lucroBruto: sql`excluded.lucro_bruto`,
          lucroLiquido: sql`excluded.lucro_liquido`,
          ativoTotal: sql`excluded.ativo_total`,
          patrimonioLiquido: sql`excluded.patrimonio_liquido`,
          caixaOperacional: sql`excluded.caixa_operacional`,
          receitaMesmoTrimestreAnoAnterior: sql`excluded.receita_mesmo_trimestre_ano_anterior`,
          sourceUrl: sql`excluded.source_url`,
          fetchedAt: sql`excluded.fetched_at`,
          paragraph: sql`excluded.paragraph`,
          embedding: sql`excluded.embedding`,
        },
      });

    total += lote.length;
    console.log(`Lote ${i + 1}/${lotes.length}: ${total}/${docs.length} documentos`);
  }
  return total;
}

async function main(): Promise<void> {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL não definida');

  const docs = lerDocumentos();
  console.log(`${docs.length} documentos lidos e validados.`);

  const pool = new pg.Pool({ connectionString: url });
  try {
    await semear(drizzle(pool), criarClienteEmbeddingsVertex(), docs);
  } finally {
    await pool.end();
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((erro: unknown) => {
    console.error(erro);
    process.exit(1);
  });
}
