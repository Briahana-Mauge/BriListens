import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { listAlbums, type Album } from '../albums.ts'
import MessageForm from '../components/MessageForm.tsx'
import { contactEmail } from '../contact.ts'
import { db } from '../firebase.ts'
import { findOwned } from '../owned.ts'
import { usePageTitle } from '../usePageTitle.ts'
import about from './About.module.css'
import styles from './Privacy.module.css'

const aCd = 'A CD you should add'
// The same order as the words above the form.
const topics = ['A question', 'Feedback or an idea', aCd, "Something isn't working", 'Just saying hi']

export default function Contact() {
  usePageTitle('Contact')
  // The Suggest page links to /contact?about=cd for people who don't want to sign in.
  const [params] = useSearchParams()
  const isAboutCd = params.get('about') === 'cd'
  // Without this it only can't say which ones I already have.
  const [collection, setCollection] = useState<Album[]>([])
  const ownedId = useMemo(() => findOwned(collection), [collection])
  useEffect(() => {
    if (db) listAlbums(db).then(setCollection, console.error)
  }, [])
  // The link here is at the bottom of other pages, so start this one at the top.
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [])

  return (
    <article className={`${about.story} ${styles.privacy}`}>
      <h1>Say hi!</h1>
      <p>
        Have a question, feedback, an idea, a CD I should add, or something that isn't working? Send it here and it goes
        straight to my email. You don't need to sign in.
      </p>
      <p>
        Want everyone to see your CD pick? Sign in and add it to the <Link to="/suggest">Suggest page</Link>.
      </p>
      <MessageForm
        topics={isAboutCd ? [aCd, ...topics.filter((topic) => topic !== aCd)] : topics}
        label="Your message"
        button="Send it"
        cdTopic={aCd}
        ownedId={ownedId}
      />
      <p>
        You can also email me at <a href={`mailto:${contactEmail}`}>{contactEmail}</a>.
      </p>
    </article>
  )
}
