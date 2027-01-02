import { doc, getDoc, setDoc, type Firestore } from 'firebase/firestore'
import type { Saved } from './statsLayout.ts'

// Each person's Stats page layouts, under their own ID. Nobody else can read them.
export async function getLayouts(db: Firestore, uid: string): Promise<Saved> {
  const saved = (await getDoc(doc(db, 'layouts', uid))).data() as Saved | undefined
  if (!saved) return { layouts: [], showing: -1 }
  return { ...saved, showing: saved.showing < saved.layouts.length ? saved.showing : -1 }
}

export async function saveLayouts(db: Firestore, uid: string, { layouts, showing }: Saved) {
  await setDoc(doc(db, 'layouts', uid), { layouts, showing })
}
