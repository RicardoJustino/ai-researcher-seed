import {
  bigint,
  index,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
  vector,
} from 'drizzle-orm/pg-core';

/** Um documento = um trimestre de uma empresa (ver DocumentoFinal em @hero/corpus). Valores em reais. */
export const documentos = pgTable(
  'documentos',
  {
    id: serial('id').primaryKey(),
    ticker: text('ticker').notNull(),
    companyName: text('company_name').notNull(),
    setor: text('setor').notNull(),
    period: text('period').notNull(),
    periodEnd: text('period_end').notNull(),
    receitaLiquida: bigint('receita_liquida', { mode: 'number' }).notNull(),
    lucroBruto: bigint('lucro_bruto', { mode: 'number' }).notNull(),
    lucroLiquido: bigint('lucro_liquido', { mode: 'number' }).notNull(),
    ativoTotal: bigint('ativo_total', { mode: 'number' }).notNull(),
    patrimonioLiquido: bigint('patrimonio_liquido', { mode: 'number' }).notNull(),
    caixaOperacional: bigint('caixa_operacional', { mode: 'number' }).notNull(),
    /** Ausente no 4º trimestre (a CVM não oferece o comparativo). */
    receitaMesmoTrimestreAnoAnterior: bigint('receita_mesmo_trimestre_ano_anterior', {
      mode: 'number',
    }),
    sourceUrl: text('source_url').notNull(),
    fetchedAt: timestamp('fetched_at', { withTimezone: true }).notNull(),
    paragraph: text('paragraph').notNull(),
    embedding: vector('embedding', { dimensions: 768 }),
  },
  (t) => [
    uniqueIndex('documentos_ticker_period_uq').on(t.ticker, t.period),
    index('documentos_embedding_hnsw_idx').using('hnsw', t.embedding.op('vector_cosine_ops')),
  ],
);

export type Documento = typeof documentos.$inferSelect;
export type NovoDocumento = typeof documentos.$inferInsert;
