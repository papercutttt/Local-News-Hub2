// Reads a content file: a few "key: value" lines between two --- lines, then the text underneath.
// Used for the posts in content/posts and the author on the About page (content/about-author.md).
function parse(raw, label = 'file') {
  const m = raw.replace(/\r\n/g, '\n').match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!m) throw new Error(`${label}: the top of the file must be between two --- lines`);
  const meta = {};
  m[1].split('\n').forEach((line) => {
    const i = line.indexOf(':');
    if (i > 0) meta[line.slice(0, i).trim()] = line.slice(i + 1).trim();
  });
  return { meta, body: m[2].trim() };
}
module.exports = { parse };
