import { z } from 'zod';

const reais = z.number().int().safe();

/** Formato dos JSONs em packages/corpus/data/documentos (DocumentoFinal do corpus). */
export const documentoSchema = z.object({
  ticker: z.string().min(1),
  companyName: z.string().min(1),
  setor: z.string().min(1),
  period: z.string().min(1),
  periodEnd: z.iso.date(),
  receitaLiquida: reais,
  lucroBruto: reais,
  lucroLiquido: reais,
  ativoTotal: reais,
  patrimonioLiquido: reais,
  caixaOperacional: reais,
  sourceUrl: z.url(),
  fetchedAt: z.iso.datetime().transform((s) => new Date(s)),
  receitaMesmoTrimestreAnoAnterior: reais.optional(),
  paragraph: z.string().min(1),
});

export type DocumentoCorpus = z.output<typeof documentoSchema>;

export const arquivoSchema = z.array(documentoSchema);
