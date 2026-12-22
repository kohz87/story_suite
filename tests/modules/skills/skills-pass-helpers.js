// For the rule-mark tests: new replies captured without one mark, as a reply made before it.

// (the newest marks: a reply made before any other mark was made before them too)
const NEWEST = ['rankTasks', 'trainMonths'];

/** Takes `name` (and the newest marks) off the marks of every reply captured until the returned function is called. */
export function unmarked(host, name) {
    const { setRuleMarks } = host.store;
    // (in place: the capture keeps the list it handed over)
    host.store.setRuleMarks = (index, names) => {
        for (const each of new Set([name, ...NEWEST])) if (names.includes(each)) names.splice(names.indexOf(each), 1);
        return setRuleMarks(index, names);
    };
    return () => { host.store.setRuleMarks = setRuleMarks; };
}
