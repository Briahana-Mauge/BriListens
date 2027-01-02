// The UK and Europe expect sites to ask before using cookies to count people. The time zone is a
// good guess at where someone is, without looking them up.
const alsoEurope = [
  'Arctic/Longyearbyen',
  'Atlantic/Reykjavik',
  'Atlantic/Canary',
  'Atlantic/Madeira',
  'Atlantic/Azores',
  'Atlantic/Faroe',
  'Africa/Ceuta',
  'Asia/Nicosia',
  'Asia/Famagusta',
  // Parts of France in other places.
  'America/Martinique',
  'America/Guadeloupe',
  'America/Cayenne',
  'Indian/Reunion',
  'Indian/Mayotte',
]

// Browsers that hide the time zone say UTC, so those get asked too.
export function mustAsk(timeZone: string | undefined) {
  return !timeZone || /^(Europe\/|(Etc\/)?(UTC|GMT)$)/.test(timeZone) || alsoEurope.includes(timeZone)
}
