// 5x7 lettering, one base-32 digit per row.
const GLYPHS = {
  A: 'ehhvhhh', B: 'uhhuhhu', C: 'ehggghe', D: 'uhhhhhu', E: 'vgguggv', F: 'vgguggg', G: 'ehgnhhe', H: 'hhhvhhh', I: 'e44444e',
  K: 'hikokih', L: 'ggggggv', M: 'hrllhhh', N: 'hhpljhh', O: 'ehhhhhe', P: 'uhhuggg', R: 'uhhukih', S: 'fgge11u', T: 'v444444',
  U: 'hhhhhhe', V: 'hhhhha4', W: 'hhhllla', X: 'hha4ahh', Y: 'hha4444', Z: 'v1248gv',
  0: 'ehjlphe', 1: '4c4444e', 2: 'eh168gv', 3: 'eh161he', 4: '26aiv22', 5: 'vgu11he', 6: '68guhhe', 7: 'v124888', 8: 'ehhehhe', 9: 'ehhf12c', '!': '4444404', '.': '0000004',
}
export const inText = (text, x, y, size) => {
  const col = Math.floor(x / size)
  const row = Math.floor(y / size)
  const glyph = GLYPHS[text[Math.floor(col / 6)]]
  return Boolean(glyph && row >= 0 && row < 7 && col % 6 < 5 && parseInt(glyph[row], 32) & (16 >> (col % 6)))
}
