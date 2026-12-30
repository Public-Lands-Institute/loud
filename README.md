# Fourtrack

Write songs in four layers (background guitar, lead, bass and drums), share them as a link, and practice with six levels of drills, riffs and jams. It was first called Loud, and the saved data still uses that name so nobody loses progress. Plain HTML, CSS and JavaScript with no build step. It works offline after the first visit.

## Try it on a computer

    python3 -m http.server 8010

Then open http://localhost:8010

## Files

- `js/riffs.js`: every drill, riff and jam, all written for this app
- `js/myriffs.js`, `js/screens/myriffs.js`: songs people write. They stay on the device unless shared, and a shared song is packed into the link itself
- `js/data.js`: the chords
- `js/songlist.js`: songs to learn, names and advice only
- `js/levels.js`: today's set, and levels
- `js/audio.js`, `js/pluck.js`, `js/drums.js`: the four layers and their volumes, the drums and the clock
- `js/pitch.js`: works out the note for the tuner, on the device
- `js/store.js`, `js/backup.js`: saves progress on the device, and in one backup file
- `js/draw.js`, `js/art.js`: tab, chord boxes and the logo
- `css/style.css`: layout. `css/loud.css`: the look
- `js/library.js`, `js/tabreader.js`, `js/screens/songs.js`: your own PDFs, stored only on the device. Never add PDFs to this repository.
- `vendor/pdfjs`: PDF.js by Mozilla, Apache License 2.0
- `sw.js`: offline copy and automatic updates. Add any new file to the list at the top.

Fonts: Archivo Black and Roboto Condensed, under the SIL Open Font License (see `fonts`).
