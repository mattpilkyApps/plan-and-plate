export const isChoiceHeading = (line) => /^choose (?:just )?one of (?:these|the following)(?: (?:options|ingredients|proteins))?:?$/i.test(line.trim())
export const endChoice = 'End ingredient choices'
const counted = (line) => /^[\d¼½¾⅓⅔⅛⅜⅝⅞]/u.test(line.trim())

export function ingredientChoiceBlocks(text = '') {
  const lines = text.split('\n')
  return lines.flatMap((line, start) => {
    if (!isChoiceHeading(line)) return []
    let end = start + 1
    while (end < lines.length && counted(lines[end])) end += 1
    return [{ start, end: end + Number(lines[end] === endChoice), options: lines.slice(start + 1, end) }]
  })
}

export function applyIngredientChoice(text, start, index) {
  const block = ingredientChoiceBlocks(text).find((candidate) => candidate.start === start)
  if (!block || !block.options[index]) return text
  const lines = text.split('\n')
  lines.splice(block.start, block.end - block.start, block.options[index])
  return lines.join('\n')
}
