// Story Director's tracker prompt blocks: the Director's rules, who knows what, the breathing rule, the Pacing paragraph of the threads feature, the Initiative line, the custom-calendar rule,
// and the change-line grammar of the agenda, hook and time kinds (the family lines of note-parts/grammar.js). Format blocks are read-only.

const block = (id, title, kind, text, values) => Object.freeze({ id, module: 'story-director', title, kind, text, ...(values ? { values } : {}) });

export const TRACKER_PROMPT_BLOCKS = Object.freeze([
    block('story-director.rules', 'Director lines: the rules', 'wording',
        'Director lines (kind first: ! agenda Name): ~ only what changed, never the whole list; - closes it (— reason); ! fires a due item (— what happened). Only on, due and arrive take a date, as <date, clock time>. Never write or decide what {{user}} does.'),
    block('story-director.who-knows', 'Who knows what', 'wording',
        'Who knows what: people know only what they saw, were told or could work out from what was left behind. This holds for off-screen plans, searches, rewards and rumours too: what only {{user}} and those with {{user}} saw, and what no one lived to tell, stays unknown to everyone else until someone tells it or works it out. They act on what they lost or found, and may guess wrong.'),
    block('story-director.breathe', 'Letting the story breathe', 'wording',
        'Let the story breathe: a chain of events builds to a resolution and then closes; after a few beats, bring it to an end rather than escalating again. When a chain of events or an arc is resolved, give the next replies to aftermath, rest, travel or quiet time with people, or skip ahead, unless {{user}} starts something. While a chain is running, a new beat grows out of what is already on screen; not every reply needs a new beat, clock or deadline, and deadlines are days, not minutes, unless the danger is already in the scene.'),
    block('story-director.pacing.threads', 'Pacing: due items', 'wording',
        'Pacing: a due item comes in only where it fits (on-screen if {{user}} is there, else later as news, signs or aftermath); never cut into or bend the scene for a beat. What cannot fit yet happens off-screen (!) or waits.'),
    block('story-director.calendar-rule', 'Dates in a calendar with no weekdays', 'wording',
        "Dates use this world's calendar only: months [[months]]; no weekdays. Never use Monday–Sunday[[real]], in narration or speech; say 'three days ago', 'yesterday' or the date ([[example]]).", () => ({ months: 'Goldwane, Frostmoot', real: ' or January–December', example: 'Goldwane 14' })),
    block('story-director.initiative', 'Initiative', 'wording',
        "Initiative: whoever the note names under Initiative takes the first step (approach, interrupt or ask) where the scene allows; {{user}}'s part stays theirs."),
    block('story-director.kind.agenda', 'Agenda, event, clock, beat and secret lines', 'format',
        "+ agenda|event|clock|beat|secret Name — summary | label: value. Labels: agenda now (where), then (what next), on, leg, arrive; event then, on; clock due, shown: none|sign|warning; beat on, reach (what it changes for {{user}}), encounter (the foes, for a fight); a secret is what must not be revealed yet. Write one when the story sets something new moving (not every reply does), e.g. + agenda Person A's errand — buys goods at Place X | then: back at dusk; + event Festival at Place X — stalls fill the square; + clock Rising water — the level climbs | shown: sign; + beat Offer from Person B — an answer is wanted | reach: {{user}} must choose"),
    block('story-director.kind.hook', 'Hook and quest lines', 'format',
        "+ hook|quest Name — a hook is an open thread or lead (a job only offered stays in the story; once {{user}} accepts it, + quest with the hook's name alone: code keeps its summary and labels, add only new ones); a quest is a job {{user}} accepted, not an errand. When a job or lead is finished, paid, failed, given up or no longer matters, close it in the same reply: - quest Name — outcome (or - hook Name) | goal | giver | reward | step | due | difficulty | type. Write a hook when someone mentions a job, rumour or trouble {{user}} could follow, e.g. + hook Missing boatman — Person A says he vanished near Place X | giver: Person A | goal: ask at the docks; once {{user}} agrees: + quest Missing boatman | reward: 20 copper"),
    block('story-director.kind.time', 'Time line', 'format',
        '~ time 9:30 am (the clock now, today; never a date, never earlier than the story time) or ! time +2h / ! time tomorrow 4:50 am (time passes; the only way into a later day; give the hour the reply implies, as next morning alone is 9 am), never both for one stretch'),
]);
