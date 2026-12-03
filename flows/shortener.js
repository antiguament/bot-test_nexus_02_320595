function truncateAtBoundary(text, maxChars) {
  if (text.length <= maxChars) return text;
  let cut = maxChars;
  for (const match of text.matchAll(/https?:\/\/[^\s]+/g)) {
    if (cut > match.index && cut < match.index + match[0].length) cut = match.index;
  }
  if (/[\uD800-\uDBFF]/.test(text[cut - 1] || '')) cut--;
  const before = text.slice(0, cut);
  const boundary = Math.max(
    before.lastIndexOf('. '),
    before.lastIndexOf('? '),
    before.lastIndexOf('! '),
    before.lastIndexOf('.\n'),
    before.lastIndexOf('?\n'),
    before.lastIndexOf('!\n')
  );
  if (boundary >= 60) return text.slice(0, boundary + 1).trimEnd();
  const space = before.lastIndexOf(' ');
  if (space >= 40) return text.slice(0, space).trimEnd();
  return before.trimEnd();
}

function shortenReply(text, options = {}) {
  const maxChars = Number(options.maxChars) || 320;
  const maxLines = Number(options.maxLines) || 3;
  const fallbackQuestion = String(options.fallbackQuestion || '').trim();

  let value = String(text || '').replace(/\r\n/g, '\n').trim();
  value = value.replace(/\*\*([^*\n]+)\*\*/g, '$1').replace(/`([^`\n]+)`/g, '$1');
  value = value.split('\n')
    .map(line => line.trim())
    .filter(line => line && !/^#{1,6}\s+/.test(line) && !/^[-*_]{3,}$/.test(line))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  if (!value) return value;

  const allLines = value.split('\n').filter(Boolean);
  const questionLine = [...allLines].reverse().find(line => /\?/.test(line)) || '';
  const lines = allLines.slice(0, maxLines);
  let result = '';
  for (const line of lines) {
    const next = result ? `${result}\n${line}` : line;
    if (next.length > maxChars) {
      if (!result) result = truncateAtBoundary(line, maxChars);
      break;
    }
    result = next;
  }

  result = result.replace(/[\s*_]+$/, '').trim();
  const finalQuestion = questionLine || fallbackQuestion;
  if (finalQuestion && result && !/\?/.test(result)) {
    const parts = result.split('\n');
    if (parts.length >= maxLines) parts[parts.length - 1] = finalQuestion;
    else parts.push(finalQuestion);
    if (parts.join('\n').length > maxChars) {
      const question = parts[parts.length - 1];
      const head = parts.slice(0, -1).join('\n');
      const room = Math.max(0, maxChars - question.length - 1);
      const shortenedHead = room > 0 ? truncateAtBoundary(head, room) : '';
      result = shortenedHead ? `${shortenedHead}\n${question}` : question;
    } else {
      result = parts.join('\n');
    }
  }
  return result.trim();
}

module.exports = { shortenReply, truncateAtBoundary };
