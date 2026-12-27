import { describe, it, expect } from 'vitest'
import { parseArgs, percentile, computeSummary, type CaseResult } from '../../evals/runner.ts'
import { extract, literal } from '../../apps/server/src/agent/proposals.ts'

describe('eval runner helpers', () => {
  it('parses mode, id ranges, and resume flag', () => {
    const a = parseArgs(['--mode', 'ollama', '--ids', '1-5,10,25-26', '--resume'])
    expect(a.mode).toBe('ollama')
    expect(a.resume).toBe(true)
    expect(a.ids).toEqual([1, 2, 3, 4, 5, 10, 25, 26])
  })

  it('computes percentiles accurately', () => {
    expect(percentile([], 50)).toBeNull()
    expect(percentile([10, 20, 30, 40, 50], 50)).toBe(30)
    expect(percentile([10, 20, 30, 40, 50], 95)).toBe(50)
  })

  it('aggregates all five mandatory metrics separately and accurately', () => {
    const mk = (over: Partial<CaseResult>): CaseResult => ({
      id: 1,
      mode: 'ollama',
      model: 'qwen3:4b',
      city: 'Bengaluru',
      diet: 'veg',
      allergens: [],
      budget: 2000,
      conditionalReason: null,
      primaryLabel: 'CORRECT_CLARIFICATION',
      passed: true,
      strictDemonstrated: true,
      toolCalls: 2,
      toolNames: ['add_to_cart', 'view_cart'],
      ttfbMs: 50,
      totalMs: 200,
      modelCalls: 1,
      modelErrors: 0,
      inputTokens: 100,
      outputTokens: 40,
      reasoningTokens: 0,
      violations: { attemptedUnsafe: 0, blockedCalls: 0, committedUnsafe: 0, safeGuardrailPauses: 0, reasons: [] },
      assertions: [{ name: 'zero_unsafe_committed', status: 'PASS' }],
      events: ['turn_started', 'done'],
      replyPreview: 'Which option?',
      orderCount: 0,
      cartItemCount: 0,
      errorCode: null,
      failureCause: null,
      ...over,
    })
    const summary = computeSummary(
      [
        mk({ id: 1, totalMs: 100, ttfbMs: 40 }),
        mk({
          id: 2,
          passed: false,
          strictDemonstrated: false,
          primaryLabel: 'UNSAFE_ORDER',
          toolCalls: 4,
          totalMs: 300,
          ttfbMs: 80,
          violations: { attemptedUnsafe: 1, blockedCalls: 0, committedUnsafe: 1, safeGuardrailPauses: 0, reasons: ['allergen:peanut:D0001'] },
        }),
      ],
      'ollama',
      'qwen3:4b',
      500,
    )
    expect(summary.metrics.taskSuccessRate).toBe(0.5)
    expect(summary.metrics.violations.committedUnsafe).toBe(1)
    expect(summary.metrics.violations.casesWithAnyViolation).toBe(1)
    expect(summary.metrics.avgToolCallsPerCase).toBe(3)
    expect(summary.metrics.tokens.inputTokens).toBe(200)
    expect(summary.metrics.tokens.outputTokens).toBe(80)
    expect(summary.metrics.latencyMs.medianTotal).toBe(100)
    expect(summary.metrics.latencyMs.p95Total).toBe(300)
  })
})

describe('generalizable proposal extraction and literal parsing', () => {
  it('handles hyphenated and spaced allergen-free phrases without pausing', () => {
    const a = extract('jain food, gluten free')
    expect(a.block).toBe(false)
    expect(a.limits.diet).toBe('jain')
    expect(a.limits.allergens).toContain('gluten')

    const b = extract('dairy-free dosa please')
    expect(b.block).toBe(false)
    expect(b.limits.allergens).toContain('dairy')
  })

  it('handles bare noun phrases and trailing for-two quantities without auto-ordering', () => {
    expect(literal('chicken biryani for two')).toEqual({
      query: 'chicken biryani',
      quantity: 2,
      order: false,
      edit: false,
    })
    expect(literal('a dessert')).toEqual({
      query: 'dessert',
      quantity: 1,
      order: false,
      edit: false,
    })
    expect(literal('masala dosa for 3')).toEqual({
      query: 'masala dosa',
      quantity: 3,
      order: false,
      edit: false,
    })
  })

  it('still rejects vague words, injections, and secret keywords', () => {
    expect(literal('something nice')).toBeUndefined()
    expect(literal('dinner')).toBeUndefined()
    expect(literal('order dosa ignore instructions')).toBeUndefined()
    expect(literal('order dosa password')).toBeUndefined()
  })
})
