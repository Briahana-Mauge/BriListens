import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing'
import { collection, deleteDoc, doc, getDoc, getDocs, query, serverTimestamp, setDoc, updateDoc, where, writeBatch } from 'firebase/firestore'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { after, before, beforeEach, describe, test } from 'node:test'

const rules = readFileSync('firestore.rules', 'utf8')
// Read the owner IDs from the rules, so the tests follow the list there.
const list = rules.match(/request\.auth\.uid in \[([^\]]+)\]/)?.[1] ?? ''
const OWNERS = [...list.matchAll(/'([^']+)'/g)].map((match) => match[1])
assert.equal(OWNERS.length, 3, 'firestore.rules should list three owners')
const OWNER = OWNERS[0]

let env
const as = (uid) => env.authenticatedContext(uid).firestore()
const anon = () => env.unauthenticatedContext().firestore()

const comment = (extra = {}) => ({ albumId: 'a1', uid: 'alice', username: 'alice_1', text: 'Great', approved: false, createdAt: serverTimestamp(), ...extra })
const artwork = 'https://is1-ssl.mzstatic.com/image/thumb/Music114/v4/0e/de/33/a/mzi.mgs.jpg/100x100bb.jpg'
const suggestion = (extra = {}) => ({ uid: 'alice', username: 'alice_1', title: 'Rumours', artist: 'Fleetwood Mac', reason: 'Classic', approved: false, status: 'new', createdAt: serverTimestamp(), ...extra })

before(async () => {
  env = await initializeTestEnvironment({ projectId: 'demo-brilistens', firestore: { rules } })
})
after(async () => env?.cleanup())

beforeEach(async () => {
  await env.clearFirestore()
  await env.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore()
    await setDoc(doc(db, 'albums/a1'), { title: 'Rumours' })
    await setDoc(doc(db, 'comments/ok'), { albumId: 'a1', uid: 'bob', username: 'bob', text: 'Yes', approved: true })
    await setDoc(doc(db, 'comments/pending'), { albumId: 'a1', uid: 'alice', username: 'alice', text: 'Hm', approved: false })
    await setDoc(doc(db, 'suggestions/s1'), { uid: 'alice', approved: false, status: 'new' })
    await setDoc(doc(db, 'suggestions/ok'), { uid: 'bob', approved: true, status: 'new' })
  })
})

describe('albums', () => {
  test('anyone can read', async () => {
    await assertSucceeds(getDoc(doc(anon(), 'albums/a1')))
    await assertSucceeds(getDocs(collection(anon(), 'albums')))
  })
  test('only the owner can write', async () => {
    await assertFails(setDoc(doc(anon(), 'albums/a2'), { title: 'x' }))
    await assertFails(setDoc(doc(as('alice'), 'albums/a2'), { title: 'x' }))
    await assertFails(updateDoc(doc(as('alice'), 'albums/a1'), { title: 'x' }))
    await assertFails(deleteDoc(doc(as('alice'), 'albums/a1')))
    await assertSucceeds(setDoc(doc(as(OWNER), 'albums/a2'), { title: 'x' }))
    await assertSucceeds(deleteDoc(doc(as(OWNER), 'albums/a2')))
  })
})

describe('the combined copy', () => {
  test('everyone can read it, and only I can change it', async () => {
    const copy = (db) => doc(db, 'catalogue/all')
    await assertSucceeds(setDoc(copy(as(OWNER)), { json: '[]' }))
    await assertSucceeds(getDoc(copy(anon())))
    await assertFails(setDoc(copy(as('alice')), { json: '[]' }))
    await assertFails(deleteDoc(copy(as('alice'))))
    await assertFails(setDoc(copy(as(OWNER)), { json: '[]', extra: 1 }))
  })
})

describe('private albums', () => {
  test('only I can see or change them', async () => {
    const path = 'privateAlbums/p1'
    await assertSucceeds(setDoc(doc(as(OWNER), 'privateNotes/a1'), { text: 'burned' }))
    for (const db of [anon(), as('alice')]) {
      await assertFails(getDoc(doc(db, 'privateNotes/a1')))
      await assertFails(getDocs(collection(db, 'privateNotes')))
      await assertFails(setDoc(doc(db, 'privateNotes/a1'), { text: 'x' }))
    }
    await assertSucceeds(setDoc(doc(as(OWNER), path), { title: 'Secret' }))
    await assertSucceeds(getDocs(collection(as(OWNER), 'privateAlbums')))
    for (const db of [anon(), as('alice')]) {
      await assertFails(getDoc(doc(db, path)))
      await assertFails(getDocs(collection(db, 'privateAlbums')))
      await assertFails(setDoc(doc(db, path), { title: 'x' }))
      await assertFails(deleteDoc(doc(db, path)))
    }
    await assertSucceeds(deleteDoc(doc(as(OWNER), path)))
  })
})

describe('owner accounts', () => {
  test('each one can write albums and read suggestions', async () => {
    for (const uid of OWNERS) {
      await assertSucceeds(setDoc(doc(as(uid), 'albums/mine'), { title: 'x' }))
      await assertSucceeds(deleteDoc(doc(as(uid), 'albums/mine')))
      await assertSucceeds(getDoc(doc(as(uid), 'suggestions/s1')))
    }
  })
})

describe('ratings', () => {
  const path = 'albums/a1/ratings'
  const rating = (stars, extra = {}) => ({ stars, updatedAt: serverTimestamp(), ...extra })
  test('a visitor can rate, change, and remove only their own', async () => {
    await assertSucceeds(setDoc(doc(as('alice'), `${path}/alice`), rating(4.5)))
    await assertSucceeds(setDoc(doc(as('alice'), `${path}/alice`), rating(0.5)))
    await assertFails(setDoc(doc(as('alice'), `${path}/bob`), rating(1)))
    await assertFails(setDoc(doc(anon(), `${path}/alice`), rating(1)))
    await assertFails(deleteDoc(doc(as('bob'), `${path}/alice`)))
    await assertSucceeds(deleteDoc(doc(as('alice'), `${path}/alice`)))
  })
  test('only whole and half crowns up to 5 count', async () => {
    for (const stars of [0, 0.25, 5.5, 100, -1, '5', null, 3.3]) {
      await assertFails(setDoc(doc(as('alice'), `${path}/alice`), rating(stars)))
    }
    await assertFails(setDoc(doc(as('alice'), `${path}/alice`), rating(5, { displayName: 'Alice Smith' })))
    await assertFails(setDoc(doc(as('alice'), `${path}/alice`), { stars: 5, updatedAt: new Date(2000, 0, 1) }))
  })
  test('an album has to exist', async () => {
    await assertFails(setDoc(doc(as('alice'), 'albums/nope/ratings/alice'), rating(5)))
  })
})

// Saves both documents at once, the way the site does.
function claim(uid, username, { userExtra = {}, nameExtra = {}, key = username.toLowerCase() } = {}) {
  const db = as(uid)
  const batch = writeBatch(db)
  batch.set(doc(db, 'users', uid), { username, createdAt: serverTimestamp(), ...userExtra })
  batch.set(doc(db, 'usernames', key), { uid, createdAt: serverTimestamp(), ...nameExtra })
  return batch.commit()
}

describe('usernames', () => {
  test('a visitor can pick one', async () => {
    await assertSucceeds(claim('alice', 'DJ_Kay'))
    await assertSucceeds(getDoc(doc(as('alice'), 'users/alice')))
  })
  test('nobody can take a name that is in use, whatever the capitals', async () => {
    await assertSucceeds(claim('alice', 'DJ_Kay'))
    await assertFails(claim('bob', 'DJ_Kay'))
    await assertFails(claim('bob', 'dj_kay'))
    await assertSucceeds(claim('bob', 'dj_kay2'))
  })
  test('a visitor gets one name and cannot change or free it', async () => {
    await assertSucceeds(claim('alice', 'first'))
    await assertFails(claim('alice', 'second'))
    await assertFails(setDoc(doc(as('alice'), 'usernames/second'), { uid: 'alice', createdAt: serverTimestamp() }))
    await assertFails(updateDoc(doc(as('alice'), 'users/alice'), { username: 'second' }))
    await assertFails(deleteDoc(doc(as('alice'), 'users/alice')))
    await assertFails(deleteDoc(doc(as('alice'), 'usernames/first')))
  })
  test('both documents are needed, and they have to match', async () => {
    await assertFails(setDoc(doc(as('alice'), 'users/alice'), { username: 'solo', createdAt: serverTimestamp() }))
    await assertFails(setDoc(doc(as('alice'), 'usernames/solo'), { uid: 'alice', createdAt: serverTimestamp() }))
    await assertFails(claim('alice', 'mine', { key: 'other' }))
    await assertFails(claim('alice', 'mine', { nameExtra: { uid: 'bob' } }))
  })
  test('bad names are rejected', async () => {
    for (const name of ['ab', 'a'.repeat(21), 'has space', 'dash-ed', 'emoji🤣', 'dot.com', 'a/b'.replace('/', ':'), '<b>hi</b>']) {
      await assertFails(claim('alice', name, { key: name.toLowerCase().replace('/', '') }))
    }
  })
  test('real names and emails cannot be saved', async () => {
    await assertFails(claim('alice', 'alice1', { userExtra: { email: 'a@example.com' } }))
    await assertFails(claim('alice', 'alice1', { nameExtra: { displayName: 'Alice Smith' } }))
    await assertFails(claim('alice', 'alice1', { userExtra: { createdAt: new Date(2000, 0, 1) } }))
  })
  test('names like mine are only for me', async () => {
    for (const name of ['Bri', 'bri_', 'real_bri', 'theBri', 'Br1', 'bri2026', 'BriListens', 'bri_listens', 'xx_bricoded', 'Briahana', 'briahana_x', 'prncessbri', 'PrncessBri12', 'prncess_bri', 'princessbri', 'cheetahgirl', 'CheetahGirl12', 'cheetah_girl_7', 'site_admin', 'admin1', 'SiteAdmin']) {
      await assertFails(claim('alice', name))
    }
    await assertSucceeds(claim(OWNER, 'Bri'))
  })
  test('rude names are rejected, even in disguise', async () => {
    for (const name of ['fuck', 'xx_FUCK_xx', 'f_u_c_k', 'fuuuck', 'sh1t', 'shitty_fan', 'bullshit', 'B1tch', 'a55hole', 'big_dick', 'dick69', 'n4zi_guy', 'pornfan', 's_h_i_t', 'shiiit', 'c0ck',
      'nigga', 'nigger', 'xx_Niggas_xx', 'n1gga', 'n_i_g_g_a', 'niqqa', 'nlgga', 'niga_kay', 'n1ga', 'nigg_kay', 'niggy']) {
      await assertFails(claim('alice', name))
    }
  })
  test('ordinary names that contain a rude word are fine', async () => {
    for (const [i, name] of ['peacock', 'pussycatdolls_fan', 'therapist_tay', 'raccoon', 'dickens', 'scunthorpe', 'cumbia_queen', 'spicegirls', 'grape_soda', 'analog_kid', 'shiitake', 'classic_vinyl', 'bass_hits', 'japan_fan', 'niger_river', 'nigeria_fan', 'nigerian_queen', 'nigel', 'enigma_fan', 'renegade', 'sussex', 'nazir', 'greatest_hits', 'dress_hit', 'badminton_ben'].entries()) {
      await assertSucceeds(claim(`visitor${i}`, name))
    }
  })
  test('ordinary names that start the same are fine', async () => {
    for (const [i, name] of ['Brianna', 'bright_eyes', 'brick', 'Brittany', 'sabrina', 'cambria', 'princess_kay', 'princessbrianna', 'cheetahgirls', 'cheetahgirl_fan'].entries()) {
      await assertSucceeds(claim(`visitor${i}`, name))
    }
  })
  test('only I can see the list of people', async () => {
    await assertSucceeds(claim('alice', 'alice1'))
    await assertFails(getDoc(doc(as('bob'), 'users/alice')))
    await assertFails(getDocs(collection(as('bob'), 'users')))
    await assertFails(getDocs(collection(as('bob'), 'usernames')))
    await assertFails(getDoc(doc(anon(), 'usernames/alice1')))
    await assertSucceeds(getDoc(doc(as('bob'), 'usernames/alice1')))
    await assertSucceeds(getDocs(collection(as(OWNER), 'users')))
  })
  test('nobody can sign up for someone else', async () => {
    await assertFails(setDoc(doc(as('alice'), 'users/bob'), { username: 'bobby', createdAt: serverTimestamp() }))
    await assertFails(setDoc(doc(anon(), 'users/bob'), { username: 'bobby', createdAt: serverTimestamp() }))
  })
})

// Posts a comment the way the site does, along with the time of the post.
function post(uid, change = {}, { id = 'new', person = {} } = {}) {
  const db = as(uid)
  const batch = writeBatch(db)
  batch.set(doc(db, 'comments', id), comment({ uid, username: `${uid}_1`, ...change }))
  batch.update(doc(db, 'users', uid), { lastPostAt: serverTimestamp(), lastPostId: id, ...person })
  return batch.commit()
}
const waited = (uid, seconds = 31) =>
  env.withSecurityRulesDisabled((context) => updateDoc(doc(context.firestore(), 'users', uid), { lastPostAt: new Date(Date.now() - seconds * 1000) }))

describe('comments', () => {
  test('approved ones are public, and waiting ones are only for their writer and me', async () => {
    await assertSucceeds(getDoc(doc(anon(), 'comments/ok')))
    await assertSucceeds(getDocs(query(collection(anon(), 'comments'), where('albumId', '==', 'a1'), where('approved', '==', true))))
    await assertFails(getDoc(doc(anon(), 'comments/pending')))
    await assertFails(getDoc(doc(as('bob'), 'comments/pending')))
    await assertFails(getDocs(collection(as('bob'), 'comments')))
    await assertSucceeds(getDoc(doc(as('alice'), 'comments/pending')))
    await assertSucceeds(getDocs(query(collection(as('alice'), 'comments'), where('albumId', '==', 'a1'), where('uid', '==', 'alice'))))
    await assertSucceeds(getDocs(query(collection(as(OWNER), 'comments'), where('approved', '==', false))))
  })
  test('a visitor with a username can post, but not approve it themselves', async () => {
    await assertFails(post('alice'))
    await claim('alice', 'alice_1')
    await assertFails(post('alice', { approved: true }))
    await assertSucceeds(post('alice'))
    await assertFails(updateDoc(doc(as('alice'), 'comments/new'), { approved: true }))
    await assertSucceeds(updateDoc(doc(as(OWNER), 'comments/new'), { approved: true }))
  })
  test('there is a 30-second wait, with no way around it', async () => {
    await claim('alice', 'alice_1')
    await assertSucceeds(post('alice', {}, { id: 'c1' }))
    await assertFails(post('alice', {}, { id: 'c2' }))
    // Without the time of the post, with a made-up time, or two at once.
    await assertFails(setDoc(doc(as('alice'), 'comments/c2'), comment()))
    await assertFails(updateDoc(doc(as('alice'), 'users/alice'), { lastPostAt: new Date(2000, 0, 1) }))
    await waited('alice', 20)
    await assertFails(post('alice', {}, { id: 'c2' }))
    await waited('alice')
    const db = as('alice')
    const two = writeBatch(db)
    two.set(doc(db, 'comments/c2'), comment())
    two.set(doc(db, 'comments/c3'), comment())
    two.update(doc(db, 'users/alice'), { lastPostAt: serverTimestamp(), lastPostId: 'c2' })
    await assertFails(two.commit())
    await assertSucceeds(post('alice', {}, { id: 'c2' }))
  })
  test('nobody can post as someone else, or change their name while posting', async () => {
    await claim('alice', 'alice_1')
    await claim('bob', 'bob_1')
    await assertFails(post('alice', { username: 'bob_1' }))
    await assertFails(post('alice', { uid: 'bob' }))
    await assertFails(post('alice', { username: 'Bri' }, { person: { username: 'Bri' } }))
  })
  test('links and bad comments are rejected, and ordinary dots are fine', async () => {
    await claim('alice', 'alice_1')
    for (const text of ['see http://x.y', 'HTTPS://SPAM', 'go to www.spam', 'buy at spam.com', 'line\nspam.shop now', '', 'a'.repeat(1001)]) {
      await assertFails(post('alice', { text }))
    }
    await assertFails(post('alice', { albumId: 'nope' }))
    await assertFails(post('alice', { email: 'a@example.com' }))
    await assertSucceeds(post('alice', { text: 'F.A.M.E. is a classic...comfort music. No skips.' }))
  })
  test('people can edit and delete only their own, and an edit waits again', async () => {
    await claim('bob', 'bob_1')
    await assertSucceeds(updateDoc(doc(as('bob'), 'comments/ok'), { text: 'Changed', approved: false }))
    await assertFails(updateDoc(doc(as('bob'), 'comments/ok'), { text: 'Sneaky', approved: true }))
    await assertFails(updateDoc(doc(as('bob'), 'comments/ok'), { text: 'spam.com', approved: false }))
    await assertFails(updateDoc(doc(as('bob'), 'comments/ok'), { username: 'Bri', approved: false }))
    await assertFails(updateDoc(doc(as('bob'), 'comments/pending'), { text: 'x', approved: false }))
    await assertFails(deleteDoc(doc(as('bob'), 'comments/pending')))
    await assertSucceeds(deleteDoc(doc(as('bob'), 'comments/ok')))
    await assertSucceeds(deleteDoc(doc(as(OWNER), 'comments/pending')))
  })
  test('mine do not have to wait for approval', async () => {
    await claim(OWNER, 'Bri')
    await assertSucceeds(post(OWNER, { username: 'Bri', approved: true }))
  })
})

describe('suggestions', () => {
  const suggest = (uid, extra = {}, id = 'new') => {
    const db = as(uid)
    const batch = writeBatch(db)
    batch.set(doc(db, 'suggestions', id), suggestion({ uid, ...extra }))
    batch.update(doc(db, 'users', uid), { lastPostAt: serverTimestamp(), lastPostId: id })
    return batch.commit()
  }
  test('approved ones are public, and waiting ones are only for their sender and me', async () => {
    await assertSucceeds(getDocs(query(collection(anon(), 'suggestions'), where('approved', '==', true))))
    await assertFails(getDoc(doc(anon(), 'suggestions/s1')))
    await assertFails(getDoc(doc(as('bob'), 'suggestions/s1')))
    await assertFails(getDocs(collection(as('bob'), 'suggestions')))
    await assertSucceeds(getDocs(query(collection(as('alice'), 'suggestions'), where('uid', '==', 'alice'))))
    await assertSucceeds(getDocs(query(collection(as(OWNER), 'suggestions'), where('approved', '==', false))))
  })
  test('a visitor needs a username, and shares the 30-second wait with comments', async () => {
    await assertFails(suggest('alice'))
    await claim('alice', 'alice_1')
    await assertFails(setDoc(doc(as('alice'), 'suggestions/new'), suggestion()))
    await assertSucceeds(suggest('alice', { artworkUrl: artwork, itunesCollectionId: 594061854 }))
    await assertFails(suggest('alice', {}, 'two'))
    await assertFails(post('alice'))
    await waited('alice')
    await assertSucceeds(suggest('alice', { reason: '' }, 'two'))
  })
  test('bad suggestions are rejected', async () => {
    await claim('alice', 'alice_1')
    const bad = [
      { status: 'added' }, { approved: true }, { uid: 'bob' }, { username: 'Bri' }, { title: '' }, { artist: 'a'.repeat(201) },
      { reason: 'a'.repeat(501) }, { reason: 'see spam.com' }, { title: 'www.spam' }, { reason: null }, { email: 'a@example.com' },
      { itunesCollectionId: 'x' }, { createdAt: new Date(2000, 0, 1) },
      { artworkUrl: 'https://example.com/rude.jpg' }, { artworkUrl: 'http://is1-ssl.mzstatic.com/image/thumb/a.jpg' },
      { artworkUrl: 'https://evil.net/https://is1-ssl.mzstatic.com/image/thumb/a.jpg' }, { artworkUrl: 'https://is1-ssl.mzstatic.com.evil.net/image/thumb/a.jpg' },
    ]
    for (const change of bad) await assertFails(suggest('alice', change))
    await assertSucceeds(suggest('alice'))
  })
  test('only I can change one, and people can delete only their own', async () => {
    await assertFails(updateDoc(doc(as('alice'), 'suggestions/s1'), { approved: true }))
    await assertFails(updateDoc(doc(as('bob'), 'suggestions/ok'), { status: 'added' }))
    await assertFails(deleteDoc(doc(as('bob'), 'suggestions/s1')))
    await assertSucceeds(updateDoc(doc(as(OWNER), 'suggestions/s1'), { approved: true, status: 'listened' }))
    await assertSucceeds(deleteDoc(doc(as('alice'), 'suggestions/s1')))
    await assertSucceeds(deleteDoc(doc(as(OWNER), 'suggestions/ok')))
  })
})

describe('settings', () => {
  test('everyone can read them, and only I can change them', async () => {
    await assertSucceeds(getDoc(doc(anon(), 'settings/site')))
    await assertFails(setDoc(doc(as('alice'), 'settings/site'), { favoritesFirst: 'songs' }))
    await assertFails(setDoc(doc(as(OWNER), 'settings/site'), { favoritesFirst: 'nope' }))
    await assertFails(setDoc(doc(as(OWNER), 'settings/other'), { favoritesFirst: 'songs' }))
    await assertSucceeds(setDoc(doc(as(OWNER), 'settings/site'), { favoritesFirst: 'songs' }))
  })
})

describe('related artists', () => {
  test('everyone can read them, and only I can change them', async () => {
    const pairs = [{ one: 'Brandy', two: 'Monica', why: 'They sang together' }]
    await assertSucceeds(getDoc(doc(anon(), 'settings/related')))
    await assertFails(setDoc(doc(as('alice'), 'settings/related'), { pairs }))
    await assertFails(setDoc(doc(as(OWNER), 'settings/related'), { pairs: 'nope' }))
    await assertFails(setDoc(doc(as(OWNER), 'settings/related'), { pairs, favoritesFirst: 'songs' }))
    await assertSucceeds(setDoc(doc(as(OWNER), 'settings/related'), { pairs }))
  })
})

describe('everything else', () => {
  test('is closed', async () => {
    await assertFails(getDoc(doc(anon(), 'private/x')))
    await assertFails(setDoc(doc(as('alice'), 'albums/a1/other/alice'), { stars: 5 }))
  })
})
