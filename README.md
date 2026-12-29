# Visual Timer
Deploy all files in this directory to the root of a public GitHub repository. In Settings > Pages, select Deploy from a branch, main, /(root), Save. Open the published HTTPS URL in iPhone Safari, then Share > Add to Home Screen (enable Open as Web App if shown). Open online once to cache files. No backend required.

Run locally: `python3 -m http.server 8000`, then open http://localhost:8000. Run logic tests: `node test.js`.

Durations: 1–180 minutes. The clock face defaults to 30 minutes and expands for longer durations. The full timer option scales to the selected duration. Timer state persists locally. Screen wake lock and sound depend on browser support; locked-screen alarms are not guaranteed. Test on actual iPhone before relying on it.
