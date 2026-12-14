// Gives one view read its own memory: the same question asked again with the same arguments is answered from the first answer, until that read ends.

/**
 * `readOnce(read)` → a reader like `read(name, args)` for one synchronous view read. Make a fresh one for each view: nothing is kept between two
 * reads, so a new reply, a chat switch or a settings change is always seen. The selectors share the answers and must not change them.
 */
export function readOnce(read) {
  const answers = new Map();
  return (name, args) => {
    const key = `${name}\n${args === undefined ? '' : JSON.stringify(args)}`;
    if (!answers.has(key)) answers.set(key, read(name, args));
    return answers.get(key);
  };
}
