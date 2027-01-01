import { collection, doc, getDoc, getDocs, type Firestore } from 'firebase/firestore'

// Everything in the database except ratings, by collection and then by ID. Those belong to
// visitors, and would take a request for every album.
export async function makeBackup(db: Firestore) {
  const names = ['albums', 'suggestions', 'comments', 'users', 'usernames']
  const [settings, ...found] = await Promise.all([
    // The rules only open this one document, not the whole collection.
    getDoc(doc(db, 'settings', 'site')),
    ...names.map((name) => getDocs(collection(db, name))),
  ])
  const data = names.map((name, index) => [name, Object.fromEntries(found[index].docs.map((item) => [item.id, item.data()]))])
  return { savedAt: new Date().toISOString(), settings: { site: settings.data() ?? {} }, ...Object.fromEntries(data) }
}
