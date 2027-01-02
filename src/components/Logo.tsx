import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { countThing } from '../analytics.ts'
import styles from './Logo.module.css'
import tips from './Tip.module.css'

const dark = '#141a26'

// The cord from each earbud, then the long one under the rest of the name.
const cords = ['M-13 -23C-13 40 17 48 106 48', 'M226 -23C226 40 196 48 106 48', 'M106 48H1243']

// One earbud. The soft tip points at the letter.
function Earbud({ x, tip }: { x: number; tip: number }) {
  return (
    <g stroke={dark} strokeWidth="5">
      <rect x={tip} y="-90" width="14" height="30" rx="7" fill="#3a465c" />
      <path d={`M${x - 7} -75h14v50a7 7 0 0 1-14 0z`} fill="white" />
      <circle cx={x} cy="-75" r="17" fill="#eef1f6" />
    </g>
  )
}

// One big ear cup, with its dark pad against the letter. Side is -1 for left, 1 for right.
function EarCup({ x, side }: { x: number; side: number }) {
  const edge = x + side * 20
  return (
    <g stroke={dark} strokeWidth="6" strokeLinejoin="round">
      <path
        d={`M${x} -109V-41C${edge - side * 4} -44 ${edge} -59 ${edge} -75S${edge - side * 4} -106 ${x} -109z`}
        fill="#eef1f6"
      />
      <rect x={side < 0 ? x : x - 13} y="-114" width="13" height="78" rx="6.5" fill="#3a465c" />
    </g>
  )
}

const band = 'M-8 -75C-8 -285 221 -285 221 -75'

// The B wears my crown and earbuds. Clicking the crown is a little surprise: it switches the
// earbuds for big headphones, here and in the browser tab. A refresh brings the earbuds back. Drawn at a letter size of 200, with the letters sitting on 0.
export default function Logo() {
  const [headphones, setHeadphones] = useState(false)

  useEffect(() => {
    const icon = document.querySelector<HTMLLinkElement>('link[rel="icon"]')
    if (icon) icon.href = headphones ? '/favicon-headphones.png?v=2' : '/favicon.png?v=4'
  }, [headphones])

  return (
    <span className={styles.logo}>
      <Link to="/" className={styles.home} aria-label="BriListens home">
        <svg viewBox="-42 -232 1360 294" aria-hidden="true">
          <g fill={dark} fontSize="200">
            <text textLength="206">B</text>
            <text x="241" textLength="1086">
              riListens
            </text>
          </g>
          {headphones ? (
            <>
              <path d={band} fill="none" stroke={dark} strokeWidth="26" />
              <path d={band} fill="none" stroke="white" strokeWidth="13" />
              <EarCup x={-2} side={-1} />
              <EarCup x={215} side={1} />
            </>
          ) : (
            <>
              <g fill="none" stroke={dark} strokeWidth="17">
                {cords.map((cord) => (
                  <path key={cord} d={cord} />
                ))}
              </g>
              <g fill="none" stroke="white" strokeWidth="8">
                {cords.map((cord) => (
                  <path key={cord} d={cord} />
                ))}
              </g>
              <g fill="white" stroke={dark} strokeWidth="5" strokeLinejoin="round">
                <rect x="91" y="38" width="30" height="20" rx="7" />
                <rect x="1241" y="38" width="40" height="20" rx="6" />
                <path d="M1283 43h22l7 5-7 5h-22z" fill="#f0c33c" />
              </g>
              <Earbud x={-13} tip={-4} />
              <Earbud x={226} tip={203} />
            </>
          )}
        </svg>
      </Link>
      {/* Keeps the surprise a surprise. */}
      <span className={`${styles.crownSpot} ${tips.tip}`} data-tip={headphones ? 'Back to earbuds' : 'Click me!'}>
        <button
          type="button"
          className={styles.crown}
          aria-label={headphones ? 'Switch the logo to earbuds' : 'Switch the logo to headphones'}
          onClick={() => {
            if (!headphones) countThing('surprise', 'Headphones')
            setHeadphones(!headphones)
          }}
        />
      </span>
    </span>
  )
}
