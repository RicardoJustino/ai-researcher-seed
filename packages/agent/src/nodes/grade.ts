import { z } from 'zod';
import type { DocumentoRecuperado } from '../db/retrieve-similar.js';
import { montarPromptGrade } from '../prompts/grade.js';

export const gradeSchema = z.object({
  sufficient: z.boolean().describe('O contexto responde a pergunta?'),
  missingAspects: z.array(z.string()).describe('Aspectos que faltam no contexto'),
});

export type GradeResultado = z.infer<typeof gradeSchema>;

/** Contrato mínimo do LLM: saída estruturada validada por um schema zod. */
export interface ClienteLlm {
  withStructuredOutput<T>(schema: z.ZodType<T>): { invoke(prompt: string): Promise<T> };
}

export interface GradeDeps {
  llm: ClienteLlm;
}

export interface GradeEstado {
  question: string;
  documents: DocumentoRecuperado[];
}

/** Factory do nó `grade`: o cliente de LLM chega por parâmetro. */
export function criarGrade({ llm }: GradeDeps) {
  const avaliador = llm.withStructuredOutput(gradeSchema);
  return async function grade(estado: GradeEstado): Promise<GradeResultado> {
    const question = estado.question.trim();
    if (!question) throw new Error('grade: a pergunta está vazia');
    const bruto = await avaliador.invoke(montarPromptGrade(question, estado.documents));
    const resultado = gradeSchema.parse(bruto);
    return resultado;
  };
}
