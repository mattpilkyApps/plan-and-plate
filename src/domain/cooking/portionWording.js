// The first count is explicit; plain text does not say which of the
// subsequent choices a lone bracketed amount goes with.
export function sourcePortionHeader(text) {
  return /^instructions for ([1-9]\d?)(?: \[for [1-9]\d?\]){1,3} portions? recipe:?$/i.exec(text.trim())
}

const amount = '(?:\\d+(?:[.,]\\d+)?(?: \\d+/\\d+|/\\d+)?|[¼½¾⅓⅔⅛⅜⅝⅞])'
const units = 'tbsp|tsp|g|kg|ml|l|cups?|oz'
const portionPair = () => new RegExp(
  `(?<![\\d/])(${amount}\\s*(${units}))\\s*\\[\\s*${amount}\\s*\\2\\s*\\](?!\\s*\\[)`, 'gi',
)

export function portionWording(step, originalCount, requestedCount) {
  if (!originalCount || !portionPair().test(step.text)) return step
  if (originalCount !== requestedCount) return { ...step, checkPortion: true }
  return {
    ...step,
    originalText: step.text,
    text: step.text.replace(portionPair(), '$1'),
  }
}
