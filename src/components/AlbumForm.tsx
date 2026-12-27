import { useState, type FormEvent } from 'react'
import { albumNumberName, type Album, type AlbumInput, type Explicitness } from '../albums.ts'
import type { AppleAlbum } from '../apple.ts'
import { readExtraSong } from '../trackOrder.ts'
import AppleSearch from './AppleSearch.tsx'
import TrackPicker from './TrackPicker.tsx'

// Text versions of every field, as the inputs hold them.
function toFields(album?: Album) {
  return {
    title: album?.title ?? '',
    artist: album?.artist ?? '',
    filterArtists: album?.filterArtists?.join('\n') ?? '',
    extraTracks: album?.extraTracks?.join('\n') ?? '',
    edition: album?.edition ?? '',
    label: album?.label ?? '',
    explicitness: album?.explicitness ?? ('' as Explicitness | ''),
    year: album ? String(album.year) : '',
    releaseDate: album?.releaseDate ?? '',
    genre: album?.genre ?? '',
    artworkUrl: album?.artworkUrl ?? '',
    myNotes: album?.myNotes ?? '',
    favorite: album?.favorite ?? false,
    myRating: album?.myRating ? String(album.myRating) : '',
    itunesCollectionId: album?.itunesCollectionId,
    spotifyAlbumId: album?.spotifyAlbumId ?? '',
    upc: album?.upc ?? '',
    hiddenTrackIds: album?.hiddenTrackIds ?? [],
    explicitTrackIds: album?.explicitTrackIds,
    trackNumbers: album?.trackNumbers ?? {},
    discStarts: album?.discStarts ?? [],
    secretSongs: album?.secretSongs ?? [],
    discCount: String(album?.discCount ?? 1),
    hasDvd: album?.hasDvd ?? false,
    hasComputerExtras: album?.hasComputerExtras ?? false,
    albumNumber: album?.albumNumber ? String(album.albumNumber) : '',
    isCompilation: album?.isCompilation ?? false,
    isSoundtrack: album?.isSoundtrack ?? false,
    isHoliday: album?.isHoliday ?? false,
  }
}

interface Props {
  album?: Album
  onSave: (input: AlbumInput) => Promise<void>
  onCancel?: () => void
}

export default function AlbumForm({ album, onSave, onCancel }: Props) {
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
      secretSongs: [],
    }))
  }

  const extraTracks = fields.extraTracks.split('\n').map((name) => name.trim()).filter(Boolean)

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!fields.explicitness) return
    const filterArtists = fields.filterArtists.split('\n').map((name) => name.trim()).filter(Boolean)
    // Forget hidden tracks I have since taken off the CD or retitled.
    const typedTitles = extraTracks.map((line) => readExtraSong(line).title)
    const secretSongs = fields.secretSongs.filter(
      (name) => typedTitles.includes(name) || (/^\d+$/.test(name) && !fields.hiddenTrackIds.includes(Number(name))),
    )
    setSaving(true)
    setError('')
    try {
      await onSave({
        ...fields,
        title: fields.title.trim(),
        artist: fields.artist.trim(),
        filterArtists: filterArtists.length ? filterArtists : undefined,
        extraTracks: extraTracks.length ? extraTracks : undefined,
        trackNumbers: Object.keys(fields.trackNumbers).length ? fields.trackNumbers : undefined,
        discStarts: fields.discStarts.some(Boolean) ? fields.discStarts : undefined,
        secretSongs: secretSongs.length ? secretSongs : undefined,
        explicitness: fields.explicitness,
        year: Number(fields.year),
        myRating: fields.myRating ? Number(fields.myRating) : undefined,
        spotifyAlbumId: fields.spotifyAlbumId.trim() || undefined,
        upc: fields.upc.replace(/\D/g, '') || undefined,
        hiddenTrackIds: fields.hiddenTrackIds.length ? fields.hiddenTrackIds : undefined,
        discCount: Number(fields.discCount) > 1 ? Number(fields.discCount) : undefined,
        albumNumber: fields.albumNumber && !fields.isCompilation ? Number(fields.albumNumber) : undefined,
      })
    } catch (caught) {
      setError(`Could not save (${(caught as { code?: string }).code ?? 'unknown error'}).`)
      setSaving(false)
    }
  }

  const text = (key: 'title' | 'artist' | 'edition' | 'label' | 'genre' | 'spotifyAlbumId' | 'upc', label: string, required = false) => (
    <p>
      <label>
        {label}
        <br />
        <input required={required} value={fields[key]} onChange={(e) => set(key, e.target.value)} />
      </label>
    </p>
  )

  return (
    <>
      <AppleSearch onPick={fill} />
      <form onSubmit={submit}>
        {text('title', 'Title', true)}
        {text('artist', 'Artist', true)}
        <p>
          <label>
            Filter under these artists (one per line, only for CDs by more than one artist)
            <br />
            <textarea rows={3} cols={40} value={fields.filterArtists} onChange={(e) => set('filterArtists', e.target.value)} />
          </label>
        </p>
        {text('edition', 'Edition (optional)')}
        <p>
          <label>
            <input type="checkbox" checked={fields.isCompilation} onChange={(e) => set('isCompilation', e.target.checked)} /> Compilation, such as
            a greatest hits
          </label>
        </p>
        <p>
          <label>
            <input type="checkbox" checked={fields.isSoundtrack} onChange={(e) => set('isSoundtrack', e.target.checked)} /> Soundtrack, from a
            movie or show
          </label>
        </p>
        <p>
          <label>
            <input type="checkbox" checked={fields.isHoliday} onChange={(e) => set('isHoliday', e.target.checked)} /> Holiday, such as a
            Christmas album
          </label>
        </p>
        {!fields.isCompilation && (
          <p>
            <label>
              Which album is it for this artist? (optional)
              <br />
              <select value={fields.albumNumber} onChange={(e) => set('albumNumber', e.target.value)}>
                <option value="">Not set</option>
                {Array.from({ length: 40 }, (_, index) => index + 1).map((number) => (
                  <option key={number} value={number}>
                    {albumNumberName(number)}
                  </option>
                ))}
              </select>
            </label>
          </p>
        )}
        <fieldset>
          <legend>What's in the case</legend>
          <p>
            <label>
              Number of music CDs
              <br />
              <input required type="number" min={1} max={20} value={fields.discCount} onChange={(e) => set('discCount', e.target.value)} />
            </label>
          </p>
          <p>
            <label>
              <input type="checkbox" checked={fields.hasDvd} onChange={(e) => set('hasDvd', e.target.checked)} /> Comes with a DVD
            </label>
          </p>
          <p>
            <label>
              <input type="checkbox" checked={fields.hasComputerExtras} onChange={(e) => set('hasComputerExtras', e.target.checked)} /> Has CD-ROM
              extras for a computer
            </label>
          </p>
        </fieldset>
        <p>
          <label>
            Explicit or clean
            <br />
            <select required value={fields.explicitness} onChange={(e) => set('explicitness', e.target.value as Explicitness | '')}>
              <option value="">Choose one</option>
              <option value="explicit">Explicit</option>
              <option value="clean">Clean</option>
              <option value="na">Not applicable</option>
            </select>
          </label>
        </p>
        <p>
          <label>
            Year
            <br />
            <input required type="number" min={1900} max={2100} value={fields.year} onChange={(e) => set('year', e.target.value)} />
          </label>
        </p>
        <p>
          <label>
            Full release date (optional, also fills in the year)
            <br />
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
          </label>
        </p>
        {text('label', 'Label (optional). For more than one, put a comma between them, like LaFace, Arista')}
        {text('upc', 'UPC, all the digits under the barcode (optional)')}
        {text('genre', 'Genre', true)}
        <p>
          <label>
            My rating
            <br />
            <select value={fields.myRating} onChange={(e) => set('myRating', e.target.value)}>
              <option value="">Not rated</option>
              {[1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5].map((crowns) => (
                <option key={crowns} value={crowns}>
                  {crowns} {crowns === 1 ? 'crown' : 'crowns'}
                </option>
              ))}
            </select>
          </label>
        </p>
        <p>
          <label>
            My notes (everyone can see these)
            <br />
            <textarea rows={4} cols={40} value={fields.myNotes} onChange={(e) => set('myNotes', e.target.value)} />
          </label>
        </p>
        <p>
          <label>
            <input type="checkbox" checked={fields.favorite} onChange={(e) => set('favorite', e.target.checked)} /> Favorite
          </label>
        </p>
        <p>
          <label>
            Artwork link
            <br />
            <input type="url" value={fields.artworkUrl} onChange={(e) => set('artworkUrl', e.target.value)} />
          </label>
        </p>
        {fields.artworkUrl && <img src={fields.artworkUrl} alt="Artwork preview" width={100} height={100} />}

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
            secretSongs={fields.secretSongs}
            onSecretSongsChange={(names) => set('secretSongs', names)}
            discCount={Number(fields.discCount) || 1}
            discStarts={fields.discStarts}
            onDiscStartsChange={(ids) => set('discStarts', ids)}
          />
        )}
        <p>
          <label>
            Songs on my CD that Apple doesn't have (one per line). Start with the track number and a dot, like 16. Rock With You
            <br />
            <textarea rows={4} cols={40} value={fields.extraTracks} onChange={(e) => set('extraTracks', e.target.value)} />
          </label>
        </p>
        {text('spotifyAlbumId', 'Spotify album ID (optional)')}
        {error && <p role="alert">{error}</p>}
        <button disabled={saving}>{saving ? 'Saving...' : album ? 'Save changes' : 'Add CD'}</button>{' '}
        {onCancel && (
          <button type="button" onClick={onCancel}>
            Cancel
          </button>
        )}
      </form>
    </>
  )
}
