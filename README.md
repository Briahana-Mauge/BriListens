# BriListens

**A living catalogue of my CD collection, where you can play previews, rate albums, and suggest what CD I should add next.**

[**Visit the site**](https://brilistens.bricoded.com)

![The collection page, with album covers in CD cases and a search box and filters above them](docs/screenshots/collection.jpg)

I come from a family of musicians, artists, DJs, and producers, and I still buy CDs. I built BriListens to show off the ones I own: my favorite albums, my collector's pieces, and the staples in my household. The design is a love letter to the 2000s CD era, with silver chrome, glossy buttons, and a disc sliding out of every case.

## What you can do

- **Browse** the collection by artist, genre, year, label, and more, or search by title, artist, or barcode
- **Play 30-second previews** of the songs on my copy of each CD
- **Hear my favorites** back to back, with autoplay and shuffle
- **See the stats**, such as my most collected artists and the decade I can't let go of
- **Rate albums, leave comments, and suggest CDs** after signing in with Google. Only a username is ever shown, and people can delete their account and everything in it themselves.

| An album | The stats |
| --- | --- |
| ![An album page with the cover, release details, ratings out of five crowns, and a music player](docs/screenshots/album.jpg) | ![The stats page, with charts of albums by decade, genre, artist, and label](docs/screenshots/stats.jpg) |
| **My favorite songs** | **The admin page, which only I can use** |
| ![The favorites page, with a music player above a list of songs](docs/screenshots/favorites.jpg) | ![The admin page, with a search box and a card for every CD](docs/screenshots/admin.jpg) |

### On a phone

<p>
  <img src="docs/screenshots/phone-collection.jpg" width="30%" alt="The collection on a phone, with one CD per row" />
  <img src="docs/screenshots/phone-album.jpg" width="30%" alt="An album page on a phone" />
  <img src="docs/screenshots/phone-songs.jpg" width="30%" alt="The player and song list on a phone" />
</p>

## Built with

- **React, TypeScript, and Vite**, with React Router and CSS Modules
- **Firebase** for the database (Firestore) and Google sign-in
- **Apple's iTunes Search API** for artwork, track lists, and previews
- **Netlify** for hosting, deployed from GitHub

It runs entirely on free plans, with no server of its own.

## The interesting parts

**The database protects itself.** With no server, anyone can talk to the database directly, so hiding a button is not security. The [Firestore rules](firestore.rules) decide who can read and write what. They hold comments and suggestions for my approval, allow one rating per person for each album, make people wait 30 seconds between posts, and turn away links and rude usernames.

**Private means private.** Anyone can read the public albums, so CDs I'm not ready to share, and my notes to myself, are kept in separate collections that only my accounts can open. Making a CD public moves it across in a single step, so it is never in both places or neither.

**One read instead of 111.** Firebase's free plan allows 50,000 reads a day, and loading each album separately would have used that up in about 440 visits. Now the whole collection loads from one combined document. It changes in the same transaction as the album itself, so a CD I hide disappears from both at once, and it repairs itself if the two ever stop matching.

**Matching the CD in my hand.** Apple's track list often differs from my copy. I can hide songs, reorder them, fix explicit labels, split discs, and add what Apple doesn't have, down to the secret song hidden at the end of the last track.

**Private lists, public totals.** Visitors can mark an album as a favorite, one they own, or one they want. Everyone sees how many people did, but each list is private. The database rules only accept a new total when it matches a change to that person's own list, so nobody can fake one.

**A page you can rearrange.** Signed-in visitors can drag, resize, hide, and recolor the boxes on the Stats page, then save two layouts. It works with a mouse, a finger, or only a keyboard, without a drag and drop library.

**Seeing who stops by.** A private dashboard shows me daily visitors, new usernames, where people came from, and the most visited pages, using Google Analytics.

**A page that holds still.** Flipping between albums used to make everything jump around. Now the top of the page keeps a standard height, and the songs and covers on either side load early, so the next CD is ready before you click. Covers load only as people scroll to them, which took the first visit on a computer from about 6 MB to 1.4 MB.

**Small on purpose.** The only libraries in the finished site are React, React Router, and Firebase. The charts, the carousel, and the music player are all built from scratch.

## Run it yourself

You need [Node.js](https://nodejs.org) and a free [Firebase](https://firebase.google.com) project with Firestore and Google sign-in turned on.

1. Install everything:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env.local`, and fill in the values from your Firebase project. `VITE_OWNER_UID` is the user ID of the account that can use the admin page.
3. In `firestore.rules`, replace the IDs in `isOwner()` with your own, then publish the rules in the Firebase console.
4. Start the site:
   ```bash
   npm run dev
   ```

### Tests

The tests run the real rules against a local copy of Firestore, so they never touch live data. They need Java.

```bash
npm run test:rules
```

If Java was unpacked into `~/.local/jdk-25`, run this first:

```bash
export JAVA_HOME="$HOME/.local/jdk-25/Contents/Home" PATH="$HOME/.local/jdk-25/Contents/Home/bin:$PATH"
```

`npm run lint` checks the code, and `npm run build` makes the finished site.

## Credits

Album covers and previews are provided courtesy of iTunes and belong to their owners. Everything is shown to celebrate the albums.

<details>
<summary>There's a surprise in the logo. Want a hint?</summary>

Try clicking the crown. 👑

</details>

---

Made by Bri at [BriCoded](https://bricoded.com).
