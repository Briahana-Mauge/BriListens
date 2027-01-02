# BriListens

A public, living catalogue of the CDs in my collection. Visitors can browse what I own, read my notes, and play 30-second previews. Signed-in visitors can rate albums, comment, and suggest CDs. Only I can edit the catalogue. This is a 2026 to 2027 portfolio project.

## How to work with me

- Build one milestone at a time. Stop after each one, tell me how to test it, and wait for my OK.
- Tell me exactly what to click when something has to be done in the Firebase, Netlify, or GitHub website.
- Never invent API methods or config. If unsure, check the current official docs and say so.
- Ask before adding a dependency that is not listed here, or anything that costs money.
- Never commit `.env.local`. Ask before pushing or deploying.
- No em dashes in any site copy.

## Status

Done:
- Firebase project created (Spark plan, no billing).

Confirm with me before starting:
- [ ] Firestore database created (Standard edition, production mode)
- [ ] Google sign-in enabled under Authentication
- [ ] Web app registered and config values copied
- [ ] GitHub repo and Netlify site created
- [x] Final address chosen: brilistens.bricoded.com

## Stack

- React + TypeScript + Vite
- React Router
- Firebase Firestore and Authentication (Google sign-in), modular SDK
- Netlify hosting, deployed from GitHub
- iTunes Search API for artwork and previews
- Spotify embed as fallback when Apple has no preview

Constraint: stay on free tiers. Do not use Cloud Functions or Cloud Storage. Link to artwork URLs instead of storing images.

## Environment variables

In `.env.local` for local work, and in Netlify's environment variables for the live site:

```
VITE_FB_API_KEY=
VITE_FB_AUTH_DOMAIN=
VITE_FB_PROJECT_ID=
VITE_FB_APP_ID=
VITE_OWNER_UID=
```

These values end up in the browser and are not secrets. Security comes from the Firestore rules. `VITE_OWNER_UID` is a comma-separated list of my account UIDs. It only controls whether admin screens are shown.

## Data model

`albums/{albumId}`
- title, artist: string
- filterArtists: string[], optional. Separate names for a CD by more than one artist, such as Chris Brown and Tyga. The artist filter and artist stats use these, or `artist` when there are none. One name on its own groups an artist's old and new names, such as `Bow Wow` on a Lil Bow Wow CD.
- otherNames: string[], optional. Other names the artist has used, needed on only one of their CDs. The artist filter lists each one, such as `Lil' Romeo (Romeo Miller)`, and search finds them. The name in `artist` counts on its own when it differs from a single `filterArtists` name. Ignored on joint albums.
- edition, label: string. The words Deluxe, Special, or Limited in `edition` add an icon beside the title on the collection page, and in the edition pill on the album page. Several labels go in `label` with commas between, such as `LaFace, Arista`. The filter and album page split them.
- explicitness: `explicit`, `clean`, or `na` (not applicable), set from my physical copy
- myRating: number, 1 to 5 in half steps, optional
- year: number
- releaseDate: string, optional. Full date as `YYYY-MM-DD`. Filled in from Apple, then checked against Wikipedia.
- genre: string. Several genres go in with commas between, like `label`.
- artworkUrl: string
- itunesCollectionId: number, optional
- spotifyAlbumId: string, optional
- upc: string, optional. Digits under the barcode, as text because many start with 0. Searchable, and shown on the album page to people who marked it "I want it". Apple can look albums up by it: `https://itunes.apple.com/lookup?upc=UPC` (tested 2026-12-27).
- hiddenTrackIds: number[], optional. Apple track IDs that are not on my CD.
- explicitTrackIds: number[], optional. All the explicit songs, saved only when Apple's own labels are wrong. An empty list means none are explicit.
- explicitSongs: string[], optional. Titles of explicit songs from `extraTracks`, ticked in Admin. One with an Apple link is explicit when Apple says so too.
- trackNumbers: map of Apple track ID to number, optional. Only songs whose spot on my CD differs from Apple's. The other songs fill in around them. With one music CD (`discCount` unset), all songs are numbered together even when Apple splits them into discs.
- discStarts: number[], optional. Apple track IDs of the first song on disc 2, disc 3, and so on. Only for CDs where Apple lists several discs as one, such as Heartbreak on a Full Moon.
- extraTracks: string[], optional. Titles of tracks on my CD that Apple does not have. A line like `16. Rock With You` puts it at track 16; without a number it goes last. `2-1. Pop (Remix)` is the first song on disc 2, which also works for a bonus disc Apple does not have. `12+. Be Like That` is a hidden song inside track 12: it is named under that track, with no number of its own. With an Apple link, it gets its own line and play button there instead. `* Girlfriend (Remix)` is a special mention: a song that is not on the CD, listed under the others with no number. An Apple Music song link at the end of a line gives that song a preview, for songs Apple has only on another album. When more than half the songs have no preview, such as on a mixtape, one note above the list says so instead of every line.
- favoriteSongs: string[], optional. My favorite songs on the CD, saved the same way as `secretSongs`. Each gets a crown on the album page and plays on `/favorites`. Separate from `favorite`, which is for whole albums.
- secretSongs: string[], optional. Hidden tracks, meaning secret songs not listed on the back of the CD. Each is an Apple track ID as text, or the title of a song from `extraTracks`. Not the same as `hiddenTrackIds`.
- bonusSongs: string[], optional. Extra songs that only some versions of the album have, saved the same way as `secretSongs`. A song can be in both, and then shows as "Hidden bonus track".
- specialBonusSongs: string[], optional. The same, for songs the CD itself calls special bonus tracks. Shows as "Special bonus track".
- discCount: number, optional. Music CDs in the case, saved only when there are 2 or more.
- `hasDvd` and `hasComputerExtras` each add an icon too, in the same places as the edition icons.
- On the collection page, 📝 marks albums with `myNotes`, and 💬 ones with approved comments, with no numbers. The comments one comes from `hasComments`, which is kept only in `catalogue/all`. Approving a comment adds it, and deleting the last one takes it off (`noteComments`). Visitors can't change the copy, so when one of them deletes the last comment, it stays for everyone else until I open that album or Admin.
- hasDvd: boolean, optional. Saved only when the album is a CD and DVD combo.
- hasComputerExtras: boolean, optional. Saved only when a CD doubles as a CD-ROM.
- needsInserts: boolean, optional. My physical CD is missing its printed artwork and liner notes. Shows "Needs artwork and liner notes" on the collection, album, and Admin pages, only when I am signed in.
- albumNumber: number, optional. Which of the artist's albums it is: 1 is the debut, 2 the sophomore.
- isOnlyAlbum: boolean, optional. The artist's only studio album. Can be ticked only on a debut. Shown under "So good, they only did it once" on `/stats`.
- isFinalAlbum: boolean, optional. The artist's last studio album. Cannot be ticked on a debut or a compilation. The album page shows a light red "Final album" pill after the album number, or a light gold "Only album" one for `isOnlyAlbum`.
- isCompilation: boolean, optional. Saved only for compilations, which have no albumNumber.
- isSoundtrack: boolean, optional. Saved only for CDs from a movie or show. Can go with isCompilation or an albumNumber.
- isHoliday: boolean, optional. Saved only for Christmas and other holiday CDs. Can go with any other type.
- isLive: boolean, optional. Saved only for albums recorded at a concert. Can go with any other specialty.
- isMixtape: boolean, optional. Saved only for mixtapes, which have no albumNumber. A DJ's mixtape goes under the DJ.
- The collection page has two filters for these. Album number: debut, sophomore, 3rd, and so on. Specialty: Compilation, Holiday, Joint album, Live, Mixtape, Soundtrack. A CD can have several specialties, and a number too. "Joint album" comes from two or more names in `filterArtists`, unless it is a compilation.
- myNotes: string
- favorite: boolean. My favorite albums.
- favoriteCover: boolean, optional. A favorite for its cover art, whatever I think of the music.
- addedAt: timestamp

`catalogue/all`
- json: string. Every public album as text, so a visit costs one read instead of one for each album (the free plan allows 50,000 reads a day). `src/albumCopy.ts` changes it in the same transaction as the album. Opening Admin makes it the first time, and fixes it if an album was changed in the Firebase console. Always save albums with the functions in `src/albums.ts`, never on their own.
- Firestore allows 1 MB for one document. 111 albums take about 67 KB.

`privateAlbums/{albumId}`
- CDs only I can see, with the same fields as `albums`. "Only I can see this CD" in Admin moves a CD between the two, keeping its ID and addedAt. `listAlbums` adds them in only when I am signed in, marked `isPrivate`, which is never saved. They show an "Only you" pill and have no comments.
- Kept apart because anyone can read everything in `albums`.

`privateNotes/{albumId}`
- text: string. "Notes to myself" in Admin, such as "burned copy". `listAlbums` adds it to the album as `ownNote` only when I am signed in. Never save it in `albums`. It shows on the album page and Admin cards, and the Admin search finds it.
- doesNotPlay: boolean, optional. My disc is too scratched to play. Added to the album the same way, and never saved in `albums`. Shows a red "CD doesn't play" pill in the same places as `needsInserts`, only for me. Admin can show only these.

`comments/{commentId}`
- albumId, uid, username, text: string. Up to 1,000 characters, no links.
- approved: boolean. False on create, except on my own comments. Goes back to false when the writer edits it.
- createdAt: timestamp
- Kept in one list instead of under each album, so Admin can show and count all the waiting ones with no extra index.

`albums/{albumId}/ratings/{uid}`
- stars: number, 0.5 to 5 in half steps
- updatedAt: timestamp
- The document ID is the visitor's UID, so each person gets one rating per album and can change or remove it. The rules and tests cover this.
- On the album page, my rating is the last pill under "About Bri's CD", theirs (crowns they click) is under "What about you?", and the average and count, from Firestore aggregation, are under "What visitors say". I rate in Admin, so I see the average and the pick totals but not the clickable crowns.

`picks/{uid}`
- favorite, own, want: string[]. Album IDs, the latest first. An album can't be in both `own` and `want`.
- last: string. The album the latest change was about. The rules need it.
- Only that person can read it. Saved with `src/picks.ts`, always together with the album's totals below.

`pickCounts/{albumId}`
- favorite, own, want: number. How many people picked it. Anyone can read it, and it never says who. The rules only accept a change that matches one in that person's `picks`.

`layouts/{uid}`
- layouts: a list of up to 2 `{ name, color, boxes }`. Each box is text, such as `artists:4`, for its name and how many of the four columns it takes.
- showing: number. The one they used last. -1 is the default layout.
- Only that person can read it. The boxes, colors, and starting layouts are in `src/statsLayout.ts`.

`users/{uid}`
- username: string, 3 to 20 letters, numbers, or underscores. Chosen once.
- createdAt: timestamp
- lastPostAt: timestamp, and lastPostId: string, optional. Saved together with each new comment. The rules use them to keep posts 30 seconds apart.
- Only that person and I can read it. Never save a real name or email here.

`usernames/{username in lowercase}`
- uid: string
- createdAt: timestamp
- Saved together with `users/{uid}`. Because the document ID is the name, nobody else can take it.

`suggestions/{id}`
- uid, username, title, artist: string. No links.
- artworkUrl: string, and itunesCollectionId: number, optional. Left out when someone types the album in. The rules only accept covers from Apple.
- reason: string, up to 500 characters, no links. Empty when they skip it.
- approved: boolean. False on create, except on my own.
- status: `new` (shown as "On the list"), `impossible` ("Impossible to find"), `noCd` ("Never made on CD"), `secondListen` ("Needs a second listen", which Admin calls Passed), `listened`, or `added`. Always `new` on create. I set it for every suggestion of an album at once.
- createdAt: timestamp
- Shares the 30-second wait with comments. Suggestions of the same album are grouped by title and artist in `src/suggestions.ts`, ignoring capitals and endings like "(Deluxe)".

`suggestionHistory/{suggestionId}`
- title, artist: string, and suggestedAt: timestamp. Saved together with each suggestion. Stays when the suggestion or the account is deleted, so it must never say who suggested it. Only I can read it, under "Every album ever suggested" in Admin. Long lists there show 12 at a time with `Pager.tsx`, which Favorites uses too.

`settings/site`
- favoritesFirst: `albums`, `songs`, or `covers`. What `/favorites` opens on. I change it in Admin. Albums when it is missing.

`settings/related`
- pairs: a list of `{ one, two, why }`. Artists who go together, shown under "Related artists" on album pages. I edit them in Admin under Settings. Artists on a joint album are linked without being listed.

`settings/hiddenAlbums`
- ids: string[]. CDs I hid after people rated them, so `src/account.ts` can still find those ratings. Only IDs, because anyone can read it.

`listAlbums` keeps the albums for 10 minutes, so moving around the site does not load them all again. Saving, editing, or deleting one clears that. Admin always asks for fresh ones.

Get totals with Firestore's aggregation queries. Do not store a counter on the album. `pickCounts` is the exception, because those lists are private and can't be counted from the browser.

## Firestore rules

Save as `firestore.rules`. The owner list holds the UIDs of my three accounts. This is a starting draft: write emulator tests for it before relying on it. The real file has moved on from this draft. `firestore.rules` and its tests are the current version.

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    function signedIn() {
      return request.auth != null;
    }
    function isOwner() {
      return signedIn() && request.auth.uid in ['b6Fr52cshgS2uM4pHStvNR9KGlf1', '3754YY750DcHIdscvsKMOgzpUsT2', 'CvPCy2KqhChCQBgQuq484AppiuB2'];
    }
    function shortText(value, max) {
      return value is string && value.size() > 0 && value.size() <= max;
    }

    match /albums/{albumId} {
      allow read: if true;
      allow write: if isOwner();

      match /comments/{commentId} {
        allow read: if isOwner() || resource.data.approved == true;
        allow create: if signedIn()
          && request.resource.data.keys().hasOnly(['uid', 'displayName', 'text', 'approved', 'createdAt'])
          && request.resource.data.uid == request.auth.uid
          && request.resource.data.approved == false
          && request.resource.data.createdAt == request.time
          && shortText(request.resource.data.displayName, 80)
          && shortText(request.resource.data.text, 1000);
        allow update, delete: if isOwner();
      }

      match /plusOnes/{uid} {
        allow read: if true;
        allow create: if signedIn()
          && request.auth.uid == uid
          && request.resource.data.keys().hasOnly(['createdAt'])
          && request.resource.data.createdAt == request.time;
        allow delete: if signedIn() && request.auth.uid == uid;
      }
    }

    match /suggestions/{id} {
      allow read, update, delete: if isOwner();
      allow create: if signedIn()
        && request.resource.data.keys().hasOnly(['uid', 'displayName', 'albumTitle', 'artist', 'reason', 'status', 'createdAt'])
        && request.resource.data.uid == request.auth.uid
        && request.resource.data.status == 'new'
        && request.resource.data.createdAt == request.time
        && shortText(request.resource.data.displayName, 80)
        && shortText(request.resource.data.albumTitle, 200)
        && shortText(request.resource.data.artist, 200)
        && shortText(request.resource.data.reason, 1000);
    }
  }
}
```

- Public comment queries must include `where('approved', '==', true)`, or Firestore will reject them.
- Use `serverTimestamp()` for `createdAt`.

## Music previews

Search when I add an album:
`https://itunes.apple.com/search?term=ARTIST+ALBUM&entity=album&limit=5`

Apple's album search returns no explicit albums, even with `explicit=Yes` (tested 2026-12-27). The Admin search also checks Apple's song search and the artist's album list, which do include them. It accepts a UPC or an Apple Music album link too.

Get tracks and `previewUrl` for a saved album:
`https://itunes.apple.com/lookup?id=COLLECTION_ID&entity=song`

Test these from the browser first. Two open risks:
- Browser cross-origin (CORS) behavior has not been verified.
- One third-party source says Apple blocks data center IPs, so a serverless proxy may not work.

Matching the track list to my CD:
- In Admin, show Apple's tracks with a checkbox each, all ticked by default. Save only the unticked ones, in `hiddenTrackIds`.
- In Admin, a text box takes missing tracks, one per line, saved in `extraTracks`. This also covers CDs Apple does not have at all.
- On the album page, leave out hidden tracks and list extra tracks after Apple's, with "No preview for this track".

If neither route works, use the Spotify embed for all albums. Apple's [terms](https://performance-partners.apple.com/search-api), checked January 1, 2027: stream previews only, never save them. Show Apple's official badge near them, unchanged, linked to that music (`AppleCredit.tsx`). Covers and previews are credited with "provided courtesy of iTunes" at the bottom of every page. Apple does not say where those words go, only that the badge is close by. Do not use Spotify's Web API for previews, since new apps lost access to preview links in November 2024.

## Pages

- `/` Collection: album art grid, filter by artist, genre, year, label, album number (debut, sophomore), specialty (compilation, holiday, joint album, live, mixtape, soundtrack), sort by artist, album title, or release date (latest or earliest). Small A to Z letters filter the page, by artist or by album depending on the sort. They are hidden when sorting by date and on phones. Artists sort by the name they are filed under, with symbols first, so *NSYNC is at the top. The filters are in one silver bar, with the letters as its second row. On screens under 900px a "Filters" button opens and closes them instead. Picked filters show as tags that take them off. Small, medium, and large buttons above the albums change their size and how many fit across, and a list button shows rows to read instead (`SizePicker.tsx`, `AlbumRow.tsx`). The choice is saved only in that browser. The columns are always centered. About 20 albums show per page (28 small, 40 in the list), rounded up to fill whole rows, with the same Previous and Next buttons as Favorites. A book button beside the sizes turns pages on and off. Off shows every album on one page. It is on at first, and the choice is saved only in that browser. Shows how many albums there are, or how many match the filters. With an artist picked, related artists show under that, from the same list as album pages.
- `/favorites` My favorite albums, songs, and cover art, with a switch between them. Music keeps playing on any of them. It opens on whichever one I picked in Admin, which also goes first in the switch. Albums are the ones marked `favorite`. `?show=albums` and `?show=songs` go straight to those, and `?show=covers` the ones marked `favoriteCover`, as a gallery of large flat covers. Albums with the most crowned songs come first, with the count under each. Covers go by date, oldest first. The songs side has every song I gave a crown, sorted by title, artist, or album, playing one preview after another. Autoplay (on at first) and Shuffle buttons control that. Every player has both (`usePlaylist.ts`), album pages too, and a choice carries over to the next one until a refresh. Shows 10 songs per page, as two columns of 5 on a computer. The page never turns by itself, so people stay in control. Clicking the song's name in the player goes to the page it is on. The list is always as tall as its tallest page, so nothing jumps. Each shows its cover, artist, and album link. The player's disc is blue with a yellow crown instead of an album cover. Asks Apple for up to 100 songs per request. The title is the switch: "Bri's favorite", then songs, albums, and cover art, with the picked one in blue.
- `/about` My story and why I made the site. The main page has only the short "Take a look" paragraph.
- `/album/:id` Detail: artwork, full release date (or just the year if there is none), my notes, my rating, visitor ratings, a speech bubble beside the artist that jumps down to the comments, previews, related artists, comments. Previous and next links at the top follow the collection's order, and the songs and covers on both sides load early. The top part has a standard height so the player stays put when flipping through CDs. On a full computer window it is short enough to show the whole player. Under 820px, only "About the album" stays beside the cover, and the other groups go under it on one line each. Phones, under 600px, stack everything, with the cover and its disc centered together and no standard height. I also see an "Edit this CD" button that opens `/admin?edit=ALBUM_ID`.
- `/stats` Fun facts about the collection, worked out in `src/stats.ts`: totals, a random CD, decades, clean or explicit (`na` counts as clean), most collected artists, labels, and genres (with ties), the CD furthest into an artist's career ("Deep in the discography"), earliest and latest release, newest addition, and where we disagree: my ratings beside the visitor's own once they have rated five of the same albums, or beside the visitor average (`src/comparing.ts`). Those averages are in `catalogue/all` as `visitorAverage`, so Stats needs no extra reads, and opening Admin updates them, at most once an hour. Album pages ask for the live average. Signed-in visitors can move, resize, and hide the boxes, pick a card color, and save two named layouts (`StatsBoard.tsx`). Everyone else sees the default layout. The bars open the collection with that filter on, such as `/?artist=Brandy` or `/?year=2000s`.
- `/my-cds` Not in the menu, and hidden from search engines. Signed-in visitors get here from "My CDs" beside their name. Their favorites, the CDs they own, and the ones they want, picked with the "What about you?" buttons on album pages (`AlbumPicks.tsx`). Everyone sees the totals under "What visitors say", and I see no buttons.
- `/account` Not in the menu, and hidden from search engines. Signed-in visitors get here from "Account" beside their name. Shows their username, what they can change, and the delete button.
- `/contact` A form that goes to listenwithbri@gmail.com, linked from the bottom of every page. Stats has a smaller one for ideas. Both are `MessageForm.tsx`, sent by Formspree (free, 50 messages a month) with no sign-in, and nothing goes in the database. Picking "A CD you should add" shows the Suggest page's album search, for people who don't want to sign in, and `/contact?about=cd` opens on it. Not Netlify Forms: on my older Netlify plan, over 100 messages in a month can pause all my sites.
- `/privacy` What the site saves, what is public, and how to contact me at listenwithbri@gmail.com. Linked from the bottom of every page and the username form.
- `/suggest` "What CD should Bri add next?"
- `/admin` Owner only, in five tabs: CDs, Comments, Suggestions, Visitors, and Settings. `?tab=comments` opens one. Each CD is a small card that opens its edit form, where the delete button is. Settings picks what Favorites opens on, and downloads a backup, because the free plan does not make any. Never commit one.

Visitor numbers: Google Analytics, in `src/analytics.ts`. One line on `/privacy` says so, because Google's terms require it. Only people in the UK and Europe are asked first, going by their time zone (`src/askFirst.ts`, `CountMe.tsx`). They can change their answer on `/privacy`. Only the real site counts, never localhost. Signing in as me marks that browser as `notAVisitor`, so my visits never count there. `countThing` also counts the songs people pick, searches that find nothing, and the headphones surprise. Leave "Page changes based on browser history events" on in Google Analytics, because that is what counts each page. The Visitors tab asks Google for my numbers with a sign-in that lasts an hour and is never saved (`src/visitors.ts`). It needs the Google Analytics Data API turned on in Google Cloud. Usernames by day come from `users`.

The menu shrinks along with the logo, and stays in the corner until 600px, where phones start and it drops under the logo. That is separate from the album page's 820px.

Design: responsive, keyboard accessible, with loading, empty, and error states. The look is the 2000s CD era: silver chrome background, glossy blue (BriCoded's `#245ce2`) and metallic gold buttons, wide futuristic lettering, my crown in the logo in BriCoded's yellow (`#eff885`) with a solid dark outline, tipped on the B, which also wears wired earbuds whose cord underlines the rest of the name (the icons in `public` are the same B, crown, and earbuds on the glossy blue, with the name on the crown in the phone one, and under the B in the headphones one). An Easter egg: clicking the crown switches the earbuds for big headphones, in the logo and the browser tab, until a refresh, and a rainbow disc sliding out of each case. Show all ratings, mine and visitors', as the same yellow crowns out of 5 on a glossy blue badge, instead of stars. Use CSS Modules, with `src/index.css` for site-wide styles. The fonts are our own copies in `public/fonts`. Show covers with `cover()` from `src/cover.ts`, which picks the size and refuses Wikipedia's cookie, and load them lazily unless they are at the top of the page. Hold space for anything that loads late, so the page does not jump. Mockups: collection https://claude.ai/artifact/WhXkBcPXhRWUFSSHCRAh2g (drawn before pink became blue), album page https://claude.ai/artifact/G3CNEsuWq62ebvayAK1BH8, suggestions page https://claude.ai/artifact/J4Xctm2u5TwCiVFMz1pKh9

## Milestones

1. **Preview check:** small test proving Apple search and playback work in a browser.
2. **Scaffold:** Vite app, routing, Firebase connection, first Netlify deploy.
3. **Sign-in and rules:** Google sign-in, owner check, rules, emulator tests.
4. **Admin:** add, edit, and delete albums with Apple search autofill and my rating.
5. **Public site:** collection grid and album page with previews. **The POC is complete here.** Previews go in this order:
   1. Get an album's tracks from Apple.
   2. Show them on the album page with play buttons.
   3. Add the track checkboxes to Admin.
   4. Add the box for missing tracks to Admin.
6. **Visitor sign-in and ratings.** Agreed 2026-12-31. These points replace anything older in this file that differs, and the data model and rules above get updated as each part is built.
   1. **Sign-in and usernames.** Browsing needs no sign-in. Rating or commenting needs Google sign-in and a username, chosen once: 3 to 20 letters, numbers, or underscores, unique whatever the capitals, with "Bri" and similar names reserved. The rules also reject rude words, with tests for names that only look rude, such as `greatest_hits`. Only the username is ever shown. Real names and emails are never saved in Firestore, because it is public.
   2. **Notes about it.** One link in the top corner, such as "Got an opinion? Sign in", is for everyone, including me. The words before "Sign in" are one of five in `AccountControls.tsx`, in a random order, changing with each new page. Signed-out visitors see the crowns and the comment box, and trying either one shows a red line saying they must sign in. What they typed is kept. The About page invites people to do the same. Say plainly that real names and emails are not shown.
   3. **Ratings.** Built. One per person for each album, half a crown to 5, and they can change it. Rating needs only Google sign-in, because no name is shown. The username comes in with the first comment or suggestion. Show the visitor average and count apart from mine.
   4. No plus-ones for now, since ratings do nearly the same job.
7. **Stats and extras.** Built: CDs by decade chart, most-collected artists and labels, oldest CD and newest addition, explicit versus clean split, a "Pick a CD for me" random button, and where visitors and I disagree most on ratings.
8. **Comments** with my approval. Built. Do this right after ratings, before milestone 7. As many as people like, but 30 seconds apart, enforced by the rules. No links. People can edit or delete their own, and an edit needs approval again. Admin lists waiting comments with Approve and Delete buttons and a count. It also has a "Remove username" button for a rude name that gets past the filter, which makes that person pick a new one.
   - People see their own comments and suggestions right away, labelled "Waiting for approval", even after a refresh. Nobody else sees them until I approve them. The rules let people read their own unapproved posts. Ratings need no approval.
   - The Admin button in the menu shows how many comments and suggestions are waiting, such as "Admin (3)". Only I see it. No emails, since that would need another service.
9. **Suggestions** on `/suggest`. Built so far: the form, approval and statuses in Admin, the waiting count, the label buttons, the grid with grouping, and the carousel. Still to build: search, sort, and loading 24 at a time. Do this right after comments, before milestone 7. Uses the same Google sign-in, username, 30-second wait, and no-links rule. The form asks for album, artist, and why, and says that suggestions are shown on the page with the username. There is no option to keep one private. Each appears on `/suggest` with the reason and my status once I approve it. Admin lists them and lets me approve, delete, or mark each as listened, added, or passed. Passed shows as "Needs a second listen" to everyone else.
   - Visitors find the album with the same Apple search as Admin, which fills in the title, artist, and cover. They can type it in if Apple does not have it, and it shows a plain cover with the title on it.
   - The rules only accept artwork links from Apple's image servers, so nobody can post their own picture.
   - Two views with a switch. Grid comes first: cover, title, artist, username, status, and a shortened reason. Carousel: one large cover at a time with the full reason, and the previous and next covers faded on each side. It moves only with arrow buttons on each side of the cover, swiping, or the left and right keys, never by itself. Build it without a library.
   - Covers are flat, with no CD case and no disc peeking out. Those are only for CDs I own.
   - One marked as added links to that album in the collection.
   - Built: buttons with counts for All, On the list, Listened, Needs a second listen, In the collection, and Can't get (impossible to find or never made on CD). A label with no albums has no button. All groups them in that order, newest to oldest inside each.
   - Search by album, artist, or username. Sort by newest, oldest, most suggested, or artist A to Z, inside the picked label. Both views follow these. Hide them until there are about 12 suggestions, and load 24 at a time.
   - Show a count above the covers, such as "42 albums suggested so far", changing to "Showing 5 of 42 albums" when searching.
   - An album several people suggest shows once, with "From 3 people" and everyone's reasons.
   - The reason is optional. People who leave it out are counted, and listed as "Also suggested by kay_plays" under the reasons.
10. **Launch:** custom domain, accessibility pass, README for the portfolio. Built: backups, page titles, and the picture and description for shared links (`public/share.png` and `index.html`).
   - **Privacy page** at `/privacy`. Built. Linked from the bottom of every page and beside the username form. Says in plain words what is saved, what is public, who else is involved, and how to contact me. Update it whenever the site starts saving something new.
   - **"Delete my account" button** on `/account` for signed-in visitors. Built, in `DeleteAccount.tsx` and `src/account.ts`. Asks first, checks with Google again, then deletes their comments, suggestions, ratings, username, and sign-in record. My own accounts have no button, because deleting one would lock me out. When the site starts saving something new about visitors, delete it here too.

Deployment reminders:
- Add a Netlify single-page app redirect so direct links to album pages work.
- Add the Netlify address and final domain to Firebase Authentication's authorized domains, or sign-in will fail there.

## Decisions I still need to make

- Money (prices paid, collection value) is set aside for now. If it returns, keep it out of `albums`, because every field there is public.
