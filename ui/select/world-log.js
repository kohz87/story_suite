// The World log's view-model: the news {{user}} knows (world events and happenings, newest first) and what the cast planner reported. Hidden plans and unheard rumours stay out.

const text = value => String(value ?? '').trim();
const list = value => (Array.isArray(value) ? value : []);

/**
 * `answers`: { world: the `director.world` view or null, problems: the turn's problem items ({ code, message, reply }), calls: how many cast planner calls this chat made }.
 * → { news: [{ name, summary, meta }], planner: { calls, problems: [{ text, reply }] } }.
 */
export function selectWorldLog(answers) {
  const a = answers ?? {};
  return {
    news: list(a.world?.news).map(item => ({
      name: text(item.name),
      summary: text(item.summary),
      meta: [text(item.state), text(item.place), text(item.when)].filter(Boolean).join(' · '),
    })),
    planner: {
      calls: Number.isInteger(a.calls) && a.calls > 0 ? a.calls : 0,
      problems: list(a.problems).filter(item => /^CAST_/.test(text(item?.code))).map(item => ({ text: text(item.message) || text(item.code), reply: Number.isInteger(item.reply) ? item.reply : null })),
    },
  };
}
