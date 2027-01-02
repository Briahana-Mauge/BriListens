import { useEffect, useSyncExternalStore } from 'react'
import { mustAsk } from './askFirst.ts'

// Google Analytics, which counts visits.
// Neither ID is a secret.
const measurementId = 'G-QE2K23H4ZL'
// The number under Admin, then Property settings, in Google Analytics. Not the same as the stream ID.
export const propertyId = '572232975'

// Only the real site counts, not my computer or Netlify's previews.
const isLive = ['brilistens.bricoded.com', 'brilistens.netlify.app'].includes(window.location.hostname)

// Set once I sign in, so my own visits on this browser never count, even signed out.
const mine = 'notAVisitor'

// 'ask' only for people in the UK and Europe who have not answered. Everyone else is a yes.
type Choice = 'yes' | 'no' | 'ask'
export const asksHere = mustAsk(Intl.DateTimeFormat().resolvedOptions().timeZone)
const answerKey = 'countMyVisits'
const listeners = new Set<() => void>()
let choice: Choice = asksHere ? savedAnswer() : 'yes'

function savedAnswer(): Choice {
  try {
    const saved = localStorage.getItem(answerKey)
    return saved === 'yes' || saved === 'no' ? saved : 'ask'
  } catch {
    return 'ask'
  }
}

export function useChoice() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => choice,
  )
}

export function choose(next: 'yes' | 'no') {
  choice = next
  try {
    localStorage.setItem(answerKey, next)
  } catch {
    // Some private windows save nothing. It still counts until they leave.
  }
  if (next === 'no') stopCounting()
  listeners.forEach((listener) => listener())
}

// Counts visits once it knows whether I am signed in, and nobody still has to be asked.
export function useCountVisits(loading: boolean, isOwner: boolean) {
  const answer = useChoice()
  useEffect(() => {
    if (loading) return
    try {
      if (isOwner) localStorage.setItem(mine, 'yes')
      if (localStorage.getItem(mine)) return
    } catch {
      // Some private windows save nothing.
    }
    if (!isOwner && answer === 'yes') startCounting()
  }, [loading, isOwner, answer])
}

const site = window as unknown as Record<string, unknown> & { dataLayer?: unknown[] }
const offSwitch = `ga-disable-${measurementId}`
let started = false

// Google's script only reads `arguments`, not a normal list.
function gtag(..._values: unknown[]) {
  // oxlint-disable-next-line prefer-rest-params
  ;(site.dataLayer ??= []).push(arguments)
}

// Something worth knowing besides the page: a song someone played, a search that found nothing, or
// the headphones surprise. Google already has a place for these two words in its reports.
export function countThing(type: 'song' | 'missing' | 'surprise', name: string) {
  if (started && !site[offSwitch]) gtag('event', 'select_content', { content_type: type, content_id: name.slice(0, 100) })
}

function startCounting() {
  if (!isLive) return
  site[offSwitch] = false
  if (started) return
  started = true
  // No advertising, and its cookies stay on this site and last a year instead of two.
  gtag('set', 'allow_google_signals', false)
  gtag('set', 'allow_ad_personalization_signals', false)
  gtag('set', 'cookie_domain', window.location.hostname)
  gtag('set', 'cookie_expires', 365 * 24 * 60 * 60)
  gtag('js', new Date())
  // It notices each new page on its own, from "Page changes based on browser history events".
  gtag('config', measurementId)
  const script = document.createElement('script')
  script.async = true
  script.src = `https://www.googletagmanager.com/gtag/js?id=${measurementId}`
  document.head.append(script)
}

function stopCounting() {
  site[offSwitch] = true
  for (const cookie of document.cookie.split('; ')) {
    const name = cookie.split('=')[0]
    if (name === '_ga' || name.startsWith('_ga_')) {
      document.cookie = `${name}=; max-age=0; path=/; domain=${window.location.hostname}`
    }
  }
}
