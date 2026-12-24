# Site Notes

A self-initiated product design concept by Garv Arora. An engineer records voice notes on a site visit, a drafting model writes the inspection report, and the engineer checks it against their own words before it goes to the client.

It has not been tested with users yet. The site, people and companies in it are fictional.

- `index.html` is the case study.
- `prototype.html` is the clickable prototype.

## Run it

Open `prototype.html` in a browser. There is no build step and nothing to install.

## What is simulated

Recording, transcription, drafting, playback, upload and sending are all simulated with sample data in `js/data.js`. The microphone is never used. Progress is saved in the browser with localStorage, and "Start over" clears it.

## Files

- `js/data.js`: the notes, the draft lines and the reasons for each flag
- `js/photos.js`: drawn stand-ins for site photos
- `js/app.js`: screens, decisions, undo, sign-off and audit trail
- `css/prototype.css`: prototype styles
- `img/`: screenshots of the prototype used in the case study
