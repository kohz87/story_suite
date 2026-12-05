// For the rule-mark tests: new replies captured without one mark, as a reply made before it.

/** Takes `name` off the marks of every reply captured until the returned function is called. */
export function unmarked(host, name) {
    const { setRuleMarks } = host.store;
    // (in place: the capture keeps the list it handed over)
    host.store.setRuleMarks = (index, names) => { if (names.includes(name)) names.splice(names.indexOf(name), 1); return setRuleMarks(index, names); };
    return () => { host.store.setRuleMarks = setRuleMarks; };
}
