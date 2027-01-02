import { useState } from 'react'

// Kept while people move around, so a choice made on one player carries over to the next.
const choices = { auto: true, shuffle: false }

// Which song is on, and what comes after it. Shared by every player on the site.
export function usePlaylist<Song extends { key: string }>(playable: Song[]) {
  const [playingKey, setPlayingKey] = useState<string | null>(null)
  const [auto, setAuto] = useState(choices.auto)
  const [shuffle, setShuffle] = useState(choices.shuffle)
  // Songs heard since the music last stopped, so shuffle does not repeat any.
  const [heard, setHeard] = useState<string[]>([])

  // With no song, the music stops.
  function play(song?: Song) {
    setPlayingKey(song?.key ?? null)
    setHeard(song ? [...heard, song.key] : [])
  }

  // The song after this one, or undefined when there are none left. With nothing playing, that is
  // the first song, or a random one when shuffling.
  function nextSong(): Song | undefined {
    if (!shuffle) return playable[playable.findIndex((song) => song.key === playingKey) + 1]
    const left = playable.filter((song) => song.key !== playingKey && !heard.includes(song.key))
    return left[Math.floor(Math.random() * left.length)]
  }

  // Leaves out the current song, so every click plays something new.
  function randomSong(): Song | undefined {
    const others = playable.filter((song) => song.key !== playingKey)
    return others[Math.floor(Math.random() * others.length)]
  }

  return {
    playingKey,
    play,
    nextSong,
    randomSong,
    songEnded: () => play(auto ? nextSong() : undefined),
    auto,
    setAuto: (on: boolean) => setAuto((choices.auto = on)),
    shuffle,
    setShuffle: (on: boolean) => setShuffle((choices.shuffle = on)),
  }
}
