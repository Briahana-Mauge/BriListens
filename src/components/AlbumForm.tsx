import { useState, type FormEvent } from 'react'
import { albumNumberName, type Album, type AlbumInput, type Explicitness } from '../albums.ts'
import type { AppleAlbum } from '../apple.ts'
import { readExtraSong } from '../trackOrder.ts'
import styles from './AlbumForm.module.css'
import AppleSearch from './AppleSearch.tsx'
import CrownPicker from './CrownPicker.tsx'
import NamesInput from './NamesInput.tsx'
import Panel from './Panel.tsx'
import TrackPicker from './TrackPicker.tsx'

// Text versions of every field, as the inputs hold them.
function toFields(album?: Album) {
  return {
    title: album?.title ?? '',
    artist: album?.artist ?? '',
    filterArtists: album?.filterArtists?.join('\n') ?? '',
    otherNames: album?.otherNames?.join('\n') ?? '',
    extraTracks: album?.extraTracks?.join('\n') ?? '',
    edition: album?.edition ?? '',
    label: album?.label ?? '',
    explicitness: album?.explicitness ?? ('' as Explicitness | ''),
    year: album ? String(album.year) : '',
    releaseDate: album?.releaseDate ?? '',
    genre: album?.genre ?? '',
    artworkUrl: album?.artworkUrl ?? '',
    needsInserts: album?.needsInserts ?? false,
    doesNotPlay: album?.doesNotPlay ?? false,
    isPrivate: album?.isPrivate ?? false,
    ownNote: album?.ownNote ?? '',
    myNotes: album?.myNotes ?? '',
    favorite: album?.favorite ?? false,
    favoriteCover: album?.favoriteCover ?? false,
    myRating: album?.myRating ? String(album.myRating) : '',
    itunesCollectionId: album?.itunesCollectionId,
    spotifyAlbumId: album?.spotifyAlbumId ?? '',
    upc: album?.upc ?? '',
    hiddenTrackIds: album?.hiddenTrackIds ?? [],
    explicitTrackIds: album?.explicitTrackIds,
    trackNumbers: album?.trackNumbers ?? {},
    discStarts: album?.discStarts ?? [],
    favoriteSongs: album?.favoriteSongs ?? [],
    secretSongs: album?.secretSongs ?? [],
    bonusSongs: album?.bonusSongs ?? [],
    specialBonusSongs: album?.specialBonusSongs ?? [],
    explicitSongs: album?.explicitSongs ?? [],
    discCount: String(album?.discCount ?? 1),
    hasDvd: album?.hasDvd ?? false,
    hasComputerExtras: album?.hasComputerExtras ?? false,
    albumNumber: album?.albumNumber ? String(album.albumNumber) : '',
    isCompilation: album?.isCompilation ?? false,
    isSoundtrack: album?.isSoundtrack ?? false,
    isHoliday: album?.isHoliday ?? false,
    isLive: album?.isLive ?? false,
    isMixtape: album?.isMixtape ?? false,
    isOnlyAlbum: album?.isOnlyAlbum ?? false,
    isFinalAlbum: album?.isFinalAlbum ?? false,
  }
}

interface Props {
  album?: Album
  // Labels and genres already in the catalogue, to suggest while I type.
  knownLabels: string[]
  knownGenres: string[]
  onSave: (input: AlbumInput) => Promise<void>
  onCancel?: () => void
}

export default function AlbumForm({ album, knownLabels, knownGenres, onSave, onCancel }: Props) {
  const [fields, setFields] = useState(() => toFields(album))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  type Fields = typeof fields
  const set = <K extends keyof Fields>(key: K, value: Fields[K]) =>
    setFields((current) => ({ ...current, [key]: value }))

  function fill(found: AppleAlbum) {
    setFields((current) => ({
      ...current,
      title: found.collectionName,
      artist: found.artistName,
      year: found.releaseDate?.slice(0, 4) ?? '',
      releaseDate: found.releaseDate?.slice(0, 10) ?? '',
      genre: found.primaryGenreName ?? '',
      artworkUrl: found.artworkUrl100 ?? '',
      itunesCollectionId: found.collectionId,
      upc: found.upc ?? current.upc,
      hiddenTrackIds: [],
      explicitTrackIds: undefined,
      trackNumbers: {},
      discStarts: [],
      favoriteSongs: [],
      secretSongs: [],
      bonusSongs: [],
      specialBonusSongs: [],
    }))
  }

  // Compilations and mixtapes don't count as one of the artist's studio albums.
  const isStudio = !fields.isCompilation && !fields.isMixtape
  const extraTracks = fields.extraTracks.split('\n').map((name) => name.trim()).filter(Boolean)

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!fields.explicitness) return
    const filterArtists = fields.filterArtists.split('\n').map((name) => name.trim()).filter(Boolean)
    // Forget favorites, hidden tracks, and bonus tracks I have since taken off the CD or retitled.
    const typedTitles = extraTracks.map(readExtraSong).flatMap((song) => (song.isInside || song.isMention ? [] : song.title))
    const isOnCd = (name: string) =>
      typedTitles.includes(name) || (/^\d+$/.test(name) && !fields.hiddenTrackIds.includes(Number(name)))
    const favoriteSongs = fields.favoriteSongs.filter(isOnCd)
    const secretSongs = fields.secretSongs.filter(isOnCd)
    const bonusSongs = fields.bonusSongs.filter(isOnCd)
    const specialBonusSongs = fields.specialBonusSongs.filter(isOnCd)
    // These can be hidden inside another track or a special mention too.
    const explicitSongs = fields.explicitSongs.filter((name) => extraTracks.some((line) => readExtraSong(line).title === name))
    const otherNames = fields.otherNames.split('\n').map((name) => name.trim()).filter(Boolean)
    setSaving(true)
    setError('')
    try {
      await onSave({
        ...fields,
        title: fields.title.trim(),
        artist: fields.artist.trim(),
        filterArtists: filterArtists.length ? filterArtists : undefined,
        otherNames: otherNames.length ? otherNames : undefined,
        extraTracks: extraTracks.length ? extraTracks : undefined,
        trackNumbers: Object.keys(fields.trackNumbers).length ? fields.trackNumbers : undefined,
        discStarts: fields.discStarts.some(Boolean) ? fields.discStarts : undefined,
        favoriteSongs: favoriteSongs.length ? favoriteSongs : undefined,
        secretSongs: secretSongs.length ? secretSongs : undefined,
        bonusSongs: bonusSongs.length ? bonusSongs : undefined,
        specialBonusSongs: specialBonusSongs.length ? specialBonusSongs : undefined,
        explicitSongs: explicitSongs.length ? explicitSongs : undefined,
        explicitness: fields.explicitness,
        year: Number(fields.year),
        myRating: fields.myRating ? Number(fields.myRating) : undefined,
        spotifyAlbumId: fields.spotifyAlbumId.trim() || undefined,
        upc: fields.upc.replace(/\D/g, '') || undefined,
        hiddenTrackIds: fields.hiddenTrackIds.length ? fields.hiddenTrackIds : undefined,
        discCount: Number(fields.discCount) > 1 ? Number(fields.discCount) : undefined,
        albumNumber: fields.albumNumber && isStudio ? Number(fields.albumNumber) : undefined,
        // Only a debut can be someone's only album, so this goes if I change the number.
        isOnlyAlbum: fields.isOnlyAlbum && fields.albumNumber === '1' && isStudio,
        isFinalAlbum: fields.isFinalAlbum && fields.albumNumber !== '1' && isStudio,
      })
    } catch (caught) {
      setError(`Could not save (${(caught as { code?: string }).code ?? 'unknown error'}).`)
      setSaving(false)
    }
  }

  type TextKey = 'title' | 'artist' | 'edition' | 'spotifyAlbumId' | 'upc'
  const text = (key: TextKey, label: string, hint?: string, required = false) => (
    <label className={styles.field}>
      {required ? `${label} *` : label}
      <input required={required} value={fields[key]} onChange={(e) => set(key, e.target.value)} />
      {hint && <small>{hint}</small>}
    </label>
  )

  type ToggleKey = 'isCompilation' | 'isSoundtrack' | 'isHoliday' | 'isLive' | 'isMixtape' | 'isOnlyAlbum' | 'isFinalAlbum' | 'hasDvd' | 'hasComputerExtras' | 'favorite' | 'favoriteCover' | 'needsInserts' | 'doesNotPlay' | 'isPrivate'
  const toggle = (key: ToggleKey, label: string) => (
    <label className={key.startsWith('favorite') ? `${styles.toggle} ${styles.favorite}` : styles.toggle}>
      <input type="checkbox" checked={fields[key]} onChange={(e) => set(key, e.target.checked)} />
      {label}
    </label>
  )

  return (
    <>
      <Panel title="Find it on Apple">
        <AppleSearch onPick={fill} />
      </Panel>
      <form className={styles.form} onSubmit={submit}>
        <p className={styles.required}>Boxes with a * need to be filled in.</p>

        <Panel title="The album">
          <div className={styles.fields}>
            {text('title', 'Title', undefined, true)}
            {text('artist', 'Artist', undefined, true)}
            <label className={styles.field}>
              Label
              <NamesInput value={fields.label} known={knownLabels} onChange={(value) => set('label', value)} />
              <small>For more than one, use commas, like LaFace, Arista</small>
            </label>
            {text('upc', 'UPC', 'All the digits under the barcode')}
            <label className={styles.field}>
              Full release date
              <input
                type="date"
                min="1900-01-01"
                max="2100-12-31"
                value={fields.releaseDate}
                onChange={(e) => {
                  const date = e.target.value
                  setFields((current) => ({ ...current, releaseDate: date, year: date ? date.slice(0, 4) : current.year }))
                }}
              />
              <small>This fills in the year too.</small>
            </label>
            <label className={styles.field}>
              Year *
              <input required type="number" min={1900} max={2100} value={fields.year} onChange={(e) => set('year', e.target.value)} />
            </label>
            <label className={styles.field}>
              Genre *
              <NamesInput required value={fields.genre} known={knownGenres} onChange={(value) => set('genre', value)} />
              <small>For more than one, use commas, like Hip-Hop/Rap, R&B/Soul</small>
            </label>
            <div className={styles.artwork}>
              {fields.artworkUrl && <img src={fields.artworkUrl} alt="Artwork preview" width={100} height={100} />}
              <label className={styles.field}>
                Artwork link
                <input type="url" value={fields.artworkUrl} onChange={(e) => set('artworkUrl', e.target.value)} />
              </label>
            </div>
          </div>
        </Panel>

        <Panel title="Album number and specialty">
          <div className={styles.fields}>
            <div className={styles.toggles}>
              {toggle('isCompilation', 'Compilation')}
              {toggle('isSoundtrack', 'Soundtrack')}
              {toggle('isHoliday', 'Holiday')}
              {toggle('isLive', 'Live')}
              {toggle('isMixtape', 'Mixtape')}
            </div>
            {isStudio && (
              <label className={styles.field}>
                Which album is it for this artist?
                <select value={fields.albumNumber} onChange={(e) => set('albumNumber', e.target.value)}>
                  <option value="">Not set</option>
                  {Array.from({ length: 40 }, (_, index) => index + 1).map((number) => (
                    <option key={number} value={number}>
                      {albumNumberName(number)}
                    </option>
                  ))}
                </select>
                <small>Count only studio albums. Leave this as "Not set" for anything else.</small>
              </label>
            )}
            {isStudio && fields.albumNumber === '1' && (
              <div className={styles.toggles}>{toggle('isOnlyAlbum', "This is the artist's only studio album")}</div>
            )}
            {isStudio && fields.albumNumber !== '1' && (
              <div className={styles.toggles}>{toggle('isFinalAlbum', "This is the artist's final studio album")}</div>
            )}
            <label className={styles.field}>
              Filter under these artists
              <textarea rows={2} value={fields.filterArtists} onChange={(e) => set('filterArtists', e.target.value)} />
              <small>
                For CDs by more than one artist, one name per line. Two or more names makes it a joint album. Also for an
                artist who changed names: put just Bow Wow here for a Lil Bow Wow CD.
              </small>
            </label>
            <label className={styles.field}>
              Other names for this artist
              <textarea rows={2} value={fields.otherNames} onChange={(e) => set('otherNames', e.target.value)} />
              <small>
                One per line, so people can find them by any name. You only need to do this on one of their CDs, and not on
                joint albums. The name in the Artist box already counts.
              </small>
            </label>
          </div>
        </Panel>

        <Panel title="My copy">
          <div className={styles.fields}>
            {text('edition', 'Edition', 'Such as Standard or Deluxe')}
            <label className={styles.field}>
              Explicit or clean *
              <select required value={fields.explicitness} onChange={(e) => set('explicitness', e.target.value as Explicitness | '')}>
                <option value="">Choose one</option>
                <option value="explicit">Explicit</option>
                <option value="clean">Clean</option>
                <option value="na">Not applicable</option>
              </select>
            </label>
            <label className={styles.field}>
              Number of music CDs *
              <input required type="number" min={1} max={20} value={fields.discCount} onChange={(e) => set('discCount', e.target.value)} />
            </label>
            <div className={styles.toggles}>
              {toggle('hasDvd', 'Comes with a DVD')}
              {toggle('hasComputerExtras', 'Has CD-ROM extras')}
            </div>
            <div className={styles.toggles}>{toggle('needsInserts', 'Needs artwork and liner notes (only you see this)')}</div>
            <div className={styles.toggles}>{toggle('doesNotPlay', "CD doesn't play (only you see this)")}</div>
            <div className={styles.toggles}>{toggle('isPrivate', 'Only I can see this CD')}</div>
            <label className={`${styles.field} ${styles.wide}`}>
              Notes to myself
              <textarea rows={2} value={fields.ownNote} onChange={(e) => set('ownNote', e.target.value)} />
              <small>Only you can see these, like "burned copy" or "case is cracked".</small>
            </label>
          </div>
        </Panel>

        <Panel title="My thoughts">
          <div className={styles.fields}>
            <div className={styles.toggles}>{toggle('favorite', 'Favorite album')}
              {toggle('favoriteCover', 'Favorite cover art')}
            </div>
            <div className={styles.field}>
              My rating
              <div className={styles.rating}>
                <CrownPicker value={fields.myRating ? Number(fields.myRating) : null} onChange={(crowns) => set('myRating', String(crowns))} />
                {fields.myRating && (
                  <button type="button" onClick={() => set('myRating', '')}>
                    Remove
                  </button>
                )}
              </div>
              <small>{fields.myRating ? `${fields.myRating} out of 5` : 'Not rated. Click a crown, or half of one.'}</small>
            </div>
            <label className={`${styles.field} ${styles.wide}`}>
              My notes
              <textarea rows={4} value={fields.myNotes} onChange={(e) => set('myNotes', e.target.value)} />
              <small>Everyone can see these.</small>
            </label>
          </div>
        </Panel>

        <Panel title="Songs">
          {(fields.itunesCollectionId || extraTracks.length > 0) && (
            <TrackPicker
              key={fields.itunesCollectionId ?? 'typed'}
              collectionId={fields.itunesCollectionId}
              hidden={fields.hiddenTrackIds}
              onHiddenChange={(ids) => set('hiddenTrackIds', ids)}
              explicit={fields.explicitTrackIds}
              onExplicitChange={(ids) => set('explicitTrackIds', ids)}
              numbers={fields.trackNumbers}
              onNumbersChange={(numbers) => set('trackNumbers', numbers)}
              extraTracks={extraTracks}
              favoriteSongs={fields.favoriteSongs}
              onFavoriteSongsChange={(names) => set('favoriteSongs', names)}
              secretSongs={fields.secretSongs}
              onSecretSongsChange={(names) => set('secretSongs', names)}
              bonusSongs={fields.bonusSongs}
              onBonusSongsChange={(names) => set('bonusSongs', names)}
              specialBonusSongs={fields.specialBonusSongs}
              onSpecialBonusSongsChange={(names) => set('specialBonusSongs', names)}
              explicitSongs={fields.explicitSongs}
              onExplicitSongsChange={(names) => set('explicitSongs', names)}
              discCount={Number(fields.discCount) || 1}
              discStarts={fields.discStarts}
              onDiscStartsChange={(ids) => set('discStarts', ids)}
            />
          )}
          <div className={`${styles.fields} ${styles.typedSongs}`}>
            <label className={`${styles.field} ${styles.wide}`}>
              Songs on my CD that Apple doesn't have
              <textarea rows={4} value={fields.extraTracks} onChange={(e) => set('extraTracks', e.target.value)} />
              <small>One per line. Start with the track number and a dot, like 16. Rock With You. For disc 2, start with the disc too, like 2-1. Pop (Remix). For a secret song
                at the end of another track, add a plus, like 12+. Be Like That. For a special
                mention that isn't on the CD, start with a star, like * Girlfriend (Remix). If Apple has the song on
                another album, paste its link at the end of the line to add a preview.</small>
            </label>
            {text('spotifyAlbumId', 'Spotify album ID')}
          </div>
        </Panel>

        <div className={styles.save}>
          <button disabled={saving}>{saving ? 'Saving...' : album ? 'Save changes' : 'Add CD'}</button>
          {onCancel && (
            <button type="button" onClick={onCancel}>
              Cancel
            </button>
          )}
          {error && <p role="alert">{error}</p>}
        </div>
      </form>
    </>
  )
}
