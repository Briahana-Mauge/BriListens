// Whole words only, so names like "Pussycat Dolls" and words like "class" are left alone.
const swearWords =
  /\b(?:(?:mother|mutha)?fuck\w*|(?:bull)?shit\w*|bitch\w*|nigg\w*|ass(?:es|hole\w*)?|puss(?:y|ies)|dick(?:s|head\w*)?|cocks?|cunts?|hoes?|whores?)\b/gi

// Keeps the first and last letters, so "Shit" becomes "S**t".
export function censor(title: string) {
  return title.replace(swearWords, (word) => word[0] + '*'.repeat(word.length - 2) + word.slice(-1))
}
