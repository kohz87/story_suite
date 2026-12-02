// The browser side of Export and Import: save a text as a file, copy a text, read a chosen file. Each takes the document so a test can give its own.

/** Saves `text` as a download named `name`; → true. */
export function downloadText(doc, name, text) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const link = doc.createElement('a');
  link.href = url;
  link.download = name;
  doc.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}

/** Copies `text` to the clipboard (a text box and the copy command where the clipboard API is not there); → true when it was copied. */
export async function copyText(doc, text) {
  try {
    await doc.defaultView.navigator.clipboard.writeText(text);
    return true;
  } catch {
    const box = doc.createElement('textarea');
    box.value = text;
    doc.body.appendChild(box);
    box.select();
    const done = doc.execCommand?.('copy') === true;
    box.remove();
    return done;
  }
}

/** The text of a chosen file (a File), or '' when it cannot be read. */
export async function readFileText(file) {
  try { return await file.text(); } catch { return ''; }
}
