# OnCentr

A browser-local trading card centering tool. Upload the front and/or back of a card, align the inner and outer border guides and confirm each side to compare centering against PSA, TAG, ACE and Beckett grade-10 criteria.

## GitHub Pages

1. Extract the release ZIP.
2. Upload the extracted files into the root of the `OnCentr` repository (not into an extra folder).
3. Commit the files to the repository's default branch.
4. In the repository's Settings → Pages, choose **Deploy from a branch**. Select the default branch (usually `main`) and **/ (root)**, then save.

The app is static and needs no backend, build command, keys, environment variables or account system. Image processing happens locally in the browser.

## Touch controls

- Swipe with one finger to scroll the page, including over the photo.
- Drag the selected inner or outer guide to adjust it.
- Pinch with two fingers to zoom; move both fingers together to pan.
- Reset restores the default guides and zoom for the current side.
- Confirm a side to enable its five individual JPEG exports. On devices supporting file sharing, choose Save Images in the native share sheet; otherwise use Downloads.

Results assess centering only, not overall card condition, authenticity or an official grading outcome.

## Files

- `index.html` — app interface
- `style.css` — responsive black-and-gold layout
- `app.js` — centering, gestures, results and JPEG export
- `.nojekyll` — optional static GitHub Pages marker

## Layouts (V8)
Standard uses opposite horizontal and vertical borders. e-Reader front estimates centering from top/right (narrow) and left/bottom (wide); the back remains standard. This is an independent approximation, not a verified grading-company formula. Use only for layouts with two matching wide and two matching narrow borders. Both axes/pairs must meet the selected company limit. ACE’s grade-10 threshold is applied to both sides as an interpretation. Changing layout unlocks results for re-confirmation. Terms & Conditions are available in Settings.

## V9 test preview
AutoCentr estimates straight card and printed borders using local image gradients. Confirm manually; card sleeves, reflections, skew, busy art and unusual designs may need manual corrections. No AI or remote API. The Install app option uses supported browser-native prompts or platform instructions. The service worker does not cache photos or private pages.

## V10 gestures
One finger scrolls the page or adjusts an active guide. Two fingers pinch to zoom and pan at zoom. The separate rotation slider provides fine adjustment near its centre and up to 180 degrees in either direction. Rotating unlocks the side; recheck the guides before confirming. Full quarter turns adjust photo orientation without cropping the source. Reset restores original orientation and symmetrical starting guides. AutoCentr measures the straightened view.
