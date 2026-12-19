import { Fragment } from 'react';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';

/**
 * Tiny Markdown renderer for assistant replies: **bold**, *italic* / _italic_, `code`, "- " bullets
 * and paragraphs. Builds React elements (never innerHTML), so a reply can't inject markup.
 */
function renderInline(text, keyPrefix) {
  const parts = [];
  const re = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*\s][^*]*\*|_[^_\s][^_]*_)/g;
  let last = 0;
  let m;
  let i = 0;
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) parts.push(text.slice(last, m.index));
    const tok = m[0];
    const key = `${keyPrefix}-${i++}`;
    if (tok.startsWith('**')) parts.push(<strong key={key}>{tok.slice(2, -2)}</strong>);
    else if (tok.startsWith('`'))
      parts.push(
        <Box key={key} component="code" sx={{ px: 0.5, borderRadius: 0.5, bgcolor: 'action.hover', fontSize: '0.85em' }}>
          {tok.slice(1, -1)}
        </Box>
      );
    else parts.push(<em key={key}>{tok.slice(1, -1)}</em>);
    last = m.index + tok.length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts;
}

export default function ChatMarkdown({ text }) {
  const blocks = [];
  let list = null;
  String(text || '')
    .split('\n')
    .forEach((raw, idx) => {
      const line = raw.replace(/\s+$/, '');
      const bullet = line.match(/^\s*[-*•]\s+(.*)$/);
      if (bullet) {
        if (!list) {
          list = [];
          blocks.push({ type: 'list', items: list, key: `l${idx}` });
        }
        list.push(bullet[1]);
        return;
      }
      list = null;
      if (!line.trim()) return;
      blocks.push({ type: 'p', text: line.replace(/^#{1,6}\s+/, ''), key: `p${idx}` });
    });

  return (
    <>
      {blocks.map((b) =>
        b.type === 'list' ? (
          <Box key={b.key} component="ul" sx={{ m: 0, mb: 0.75, pl: 2.5 }}>
            {b.items.map((item, i) => (
              <Typography key={i} component="li" variant="body2" sx={{ mb: 0.25 }}>
                {renderInline(item, `${b.key}-${i}`)}
              </Typography>
            ))}
          </Box>
        ) : (
          <Typography key={b.key} variant="body2" sx={{ mb: 0.75, '&:last-child': { mb: 0 } }}>
            <Fragment>{renderInline(b.text, b.key)}</Fragment>
          </Typography>
        )
      )}
    </>
  );
}
