import { useEffect } from 'react'
import { Link } from 'react-router'
import MessageForm from '../components/MessageForm.tsx'
import { contactEmail } from '../contact.ts'
import { usePageTitle } from '../usePageTitle.ts'
import about from './About.module.css'
import styles from './Privacy.module.css'

export default function Contact() {
  usePageTitle('Contact')
  // The link here is at the bottom of other pages, so start this one at the top.
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [])

  return (
    <article className={`${about.story} ${styles.privacy}`}>
      <h1>Say hi!</h1>
      <p>
        Have a question, an idea, or something that isn't working? Send it here and it goes straight to my email. Want to
        tell me about a CD? <Link to="/suggest">Suggest it here</Link> so everyone can see it.
      </p>
      <MessageForm
        topics={['Just saying hi', 'A question', 'An idea for the site', "Something isn't working"]}
        label="Your message"
        button="Send it"
      />
      <p>
        You can also email me at <a href={`mailto:${contactEmail}`}>{contactEmail}</a>.
      </p>
    </article>
  )
}
