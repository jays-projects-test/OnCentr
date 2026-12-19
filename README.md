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
