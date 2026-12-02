import { signedInFn, ZiteError } from 'zitejs/start';
import { zite } from 'zitejs/db';

export const getUsageStats = signedInFn({ method: 'GET', description: 'Average tokens and credits per reply by effort, for admins' }).handler(async ({ context }) => {
  const email = context.user.email.toLowerCase();
  const { records } = await zite.admins.findAll({ filters: { email: { contains: email.split('@')[0] } }, limit: 100 });
  if (!records.some(r => r.email?.toLowerCase() === email)) throw new ZiteError('FORBIDDEN', 'Admins only.');

  const [byEffort, kb] = await Promise.all([
    zite.sql({
      query: `SELECT "effort", COUNT(*) AS n, AVG("inputTokens") AS input, AVG("outputTokens") AS output, AVG("reasoningTokens") AS reasoning,
                AVG("creditsCharged") AS credits, SUM("creditsCharged") AS total, COUNT(*) FILTER (WHERE "status" = 'stopped') AS stopped,
                COUNT(*) FILTER (WHERE "status" = 'failed') AS failed
              FROM "UsageLog" WHERE "status" IN ('completed','stopped','failed') GROUP BY "effort"`,
    }),
    zite.sql({ query: `SELECT COUNT(*) AS n FROM "UsageLog" WHERE "status" = 'knowledge base'` }),
  ]);
  const num = (v: unknown) => Math.round(Number(v ?? 0) * 10) / 10;
  return {
    efforts: (['low', 'standard', 'high'] as const).map(effort => {
      const r = byEffort.rows.find(x => x.effort === effort);
      return { effort, replies: num(r?.n), input: num(r?.input), output: num(r?.output), reasoning: num(r?.reasoning), credits: num(r?.credits), total: num(r?.total), stopped: num(r?.stopped), failed: num(r?.failed) };
    }),
    knowledgeBaseAnswers: num(kb.rows[0]?.n),
  };
});
