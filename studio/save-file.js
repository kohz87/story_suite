// The job: handing a made file to the browser as a download.

/** Downloads `{ name, bytes }` as `type` in the page `doc`. */
export function saveFile(doc, { name, bytes }, type) {
    const url = URL.createObjectURL(new Blob([bytes], { type }));
    const link = doc.createElement('a');
    link.href = url; link.download = name;
    doc.body.appendChild(link);
    link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}
