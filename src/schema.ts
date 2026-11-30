import { z } from 'zod'

const id = z.string().min(1)
const ids = z.array(id)
const node = z.object({ id, label: id, kind: id.optional(), description: id.optional(), question_ids: ids.optional() })
const edge = z.object({ source: id, target: id, label: id, explanation: id.optional(), kind: id.optional() })
const graphShape = { nodes: z.array(node), edges: z.array(edge) }
const mechanismGraph = z.object({ kind: id, ...graphShape })
const prompt = z.object({ id, question_id: id, prompt: id })
const answer = { model_answer: id, grading: z.literal('self_assessment'), explanation: id.optional(), scenario: id.optional(), related_question_ids: ids.optional() }
const section = z.object({ heading: id, text: id })
export const moduleSchema = z.object({
  schema_version: id, language: id, title: id, description: id, source_policy: id,
  topics: z.array(z.object({ id, title: id, question_ids: ids })).min(1),
  questions: z.array(z.object({
    id, number: z.number().int().positive(), topic_id: id, title: id,
    definition_and_context: id.optional(), answer_sections: z.array(section).min(1),
    oral_answer: id.optional(), oral_outline: ids.optional(), pathogenesis_summary: id.optional(),
    graph: mechanismGraph.optional(),
    expanded_graph: mechanismGraph.extend({ title: id, origin: id }).optional(),
    related_question_ids: ids.default([]), table_ids: ids.default([]), source_note: id.optional(),
    source_ids: ids.default([]), key_recall: z.object({ prompt: id, answer: id }).optional(),
    follow_up_questions: ids.optional(), scientific_notes: z.array(section).optional(),
  })).min(1),
  tables: z.array(z.object({ id, title: id, question_ids: ids, columns: ids, rows: z.array(ids) })).default([]),
  flashcards: z.array(z.object({ id, question_id: id, front: id, back: id, kind: id.optional(), explanation: id.optional() })).default([]),
  exercises: z.array(z.discriminatedUnion('kind', [
    prompt.extend({ kind: z.literal('ordering'), steps: z.array(z.object({ id, label: id })).min(2), correct_order: ids, explanation: id, transition_explanations: ids.optional() }),
    prompt.extend({ kind: z.literal('single_choice'), choices: z.array(z.object({ id, text: id })).min(2), correct_choice_id: id, explanation: id }),
    prompt.extend({ kind: z.literal('case'), ...answer }),
    prompt.extend({ kind: z.literal('short_answer'), ...answer }),
  ])).default([]),
  topic_maps: z.array(z.object({ id, topic_id: id.optional(), ...graphShape })).default([]),
  glossary: z.array(z.object({ term: id, definition: id, aliases: ids.optional(), question_ids: ids.optional(), topic_ids: ids.optional() })).default([]),
  sources: z.array(z.object({ id, name: id, kind: id, sections: id.optional(), url: z.url({ protocol: /^https?$/ }).optional(), alternate_url: z.url({ protocol: /^https?$/ }).optional() })).default([]),
  reference_sections: z.array(z.object({ id, topic_id: id, source_file: id, page: z.number().int().positive(), text: id, status: id.optional() })).default([]),
})

export const metadataSchema = z.object({
  id: z.string().regex(/^[a-z0-9][a-z0-9-]*$/), number: z.number().int().positive(), title: id, description: id,
  expectedCounts: z.record(z.string(), z.number().int().nonnegative()).optional(),
  exam: z.object({ minutes: z.number().int().min(1).max(120), pools: z.array(z.object({
    topic: id, count: z.number().int().positive(), range: z.tuple([z.number().int().positive(), z.number().int().positive()]).optional(),
  })).min(1) }),
  topics: z.record(z.string(), z.object({
    title: id.optional(), accent: z.enum(['indigo', 'amber', 'rose', 'teal']).optional(),
    art: z.enum(['cell', 'inflammation', 'fever', 'allergy']).optional(), description: id.optional(),
  })).default({}),
})

export type Knowledge = z.infer<typeof moduleSchema>
export type Metadata = z.infer<typeof metadataSchema>
export type Question = Knowledge['questions'][number]
export type Topic = Knowledge['topics'][number]
export type GlossaryEntry = Knowledge['glossary'][number]
export type Flashcard = Knowledge['flashcards'][number]
export type StudyTable = Knowledge['tables'][number]
export type Exercise = Knowledge['exercises'][number]
export type Quiz = Extract<Exercise, { kind: 'single_choice' }>
export type Ordering = Extract<Exercise, { kind: 'ordering' }>
export type ClinicalCase = Extract<Exercise, { kind: 'case' }>
export type GraphData = NonNullable<Question['graph']> | Knowledge['topic_maps'][number]
