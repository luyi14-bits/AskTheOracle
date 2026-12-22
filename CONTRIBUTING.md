# Contributing to AskTheOracle

Thanks for your interest! This is a small, focused project — contributions are welcome but please read this first.

## Quick Rules

1. **Before coding** — open an issue to discuss what you want to change
2. **Keep it simple** — this is a zero-dependency static site, no frameworks
3. **One thing per PR** — don't bundle unrelated changes
4. **Test manually** — open `index.html` in at least 2 browsers before submitting

## Development

```bash
# Just open the file — no build step
open index.html

# Or serve locally
python -m http.server 8080
```

## Code Style

- Plain JavaScript (ES5+), no transpilation
- Chinese comments are fine
- Follow existing patterns in `ui/app.js`

## Project Architecture

```
ui/
├── app.js           # Mode routing, casting and result rendering
├── dial.js          # Lines, cups and the six-position dial
├── motion.js        # Playback, cancellation, replay and sound
├── motion.css       # Responsive animation stage
├── daily.js         # Sunrise and six lines
├── lot.js           # Shaking, drawing and revealing a stick
├── forms.js         # Blossom, chart, brush and six palaces
├── toss.js          # Coins and divination blocks
├── base.css         # Shared layouts
├── ritual.css       # Stage, responsive controls and navigation
└── reading.css      # Readings, charts and journal
js/
├── gua-data.js      # 64 hexagrams
├── stroke-data.js   # Character stroke lookup
├── plain-data.js    # Chinese readings
├── interpretation.js # Reading sections and focus
├── bazi.js          # Birth chart and local time
└── journal.js       # Private local journal and PNG export
```

## License

By contributing, you agree to license your contributions under the [MIT + NO CLAUDE License (MITNC-1.0)](LICENSE). Preserve the separate notices for any third-party materials.
