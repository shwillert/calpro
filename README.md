# CalPro

A personal food, workout and weight tracker that runs as a web app on an iPhone.
All personal data stays on the phone. No account, no subscription.

## Install on iPhone
1. Open the site in Safari (it must be served over HTTPS).
2. Share button, then "Add to Home Screen".
3. Open it from the home screen and set up your profile there.

## Run and test
    python3 -m http.server 8000
    node --test tests/core.test.js
    node tests/e2e.cjs <screenshot folder>

When files change, bump `VERSION` in `sw.js` so phones pick up the update.

## Data credits
Reference foods: TempoLife dataset (tempolife.app), CC-BY-4.0, derived from USDA FoodData Central.
Barcodes: Open Food Facts, ODbL. Barcode reading: ZXing.
