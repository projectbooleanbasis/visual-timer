# Visual Timer

Tap or drag around the clock face, or enter 1–60 minutes, then start the timer.
The countdown fills the clock at the start and shrinks in proportion to the
remaining time. The app saves timer state on the device.

Open the published HTTPS URL in iPhone Safari, then choose **Share → Add to Home
Screen**. Enable **Open as Web App** if shown. Launch the app online once to
cache its files for offline use. Screen wake lock and the completion chime
depend on browser support and whether the app stays active.

## Local testing

Run `node test.js` for the logic tests. Serve the app with
`python3 -m http.server 8000` from this directory.

To run browser tests, install Playwright and Chromium, then run
`node test-browser.js http://localhost:8000/` while the server is running.

```sh
npm install --no-save --package-lock=false playwright
npx playwright install chromium
```

The browser test also accepts the deployed HTTPS site URL. It checks two
iPhone-sized viewports, touch selection, countdown, chime scheduling, and
offline loading.
