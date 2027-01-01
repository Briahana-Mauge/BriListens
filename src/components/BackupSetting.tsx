import type { Firestore } from 'firebase/firestore'
import { useState } from 'react'
import { makeBackup } from '../backup.ts'
import Panel from './Panel.tsx'

// The free Firebase plan does not back anything up, so this saves a copy to my computer.
export default function BackupSetting({ db }: { db: Firestore }) {
  const [message, setMessage] = useState('')
  const [saving, setSaving] = useState(false)

  async function download() {
    setSaving(true)
    setMessage('')
    try {
      const backup = await makeBackup(db)
      const link = document.createElement('a')
      link.href = URL.createObjectURL(new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' }))
      // This style writes dates as 2026-12-31, in my own time zone.
      link.download = `brilistens-backup-${new Date().toLocaleDateString('en-CA')}.json`
      link.click()
      URL.revokeObjectURL(link.href)
      setMessage(`Saved ${Object.keys(backup.albums).length + Object.keys(backup.privateAlbums).length} albums to your Downloads folder.`)
    } catch (caught) {
      console.error(caught)
      setMessage('Could not make the backup. Try again.')
    }
    setSaving(false)
  }

  return (
    <Panel title="Backup">
      <p style={{ margin: '0 0 12px' }}>
        Saves a copy of your albums, comments, suggestions, and usernames. Keep the file private. Once a month is plenty, or
        after adding a lot of CDs.
      </p>
      <button type="button" disabled={saving} onClick={download}>
        {saving ? 'Saving...' : 'Download a backup'}
      </button>{' '}
      <span role="status" style={{ fontWeight: 600 }}>
        {message}
      </span>
    </Panel>
  )
}
