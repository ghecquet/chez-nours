# Local review fonts

Runtime files:

- `CormorantGaramond-latin-ext.woff2` — variable weight 300–700, display;
- `Jost-latin-ext.woff2` — variable weight 300–700, body/interface.

Both were created with `pyftsubset` from the corresponding variable TTF files downloaded on 2026-10-29 from the official `google/fonts` repository:

- `https://raw.githubusercontent.com/google/fonts/main/ofl/cormorantgaramond/CormorantGaramond%5Bwght%5D.ttf`
- `https://raw.githubusercontent.com/google/fonts/main/ofl/jost/Jost%5Bwght%5D.ttf`

Subset coverage is Latin, Latin Extended, common punctuation and the euro sign, sufficient for the representative French, English and Spanish review strings. Runtime formats are WOFF2; the official source TTFs are retained beside them for provenance and reproducibility.

Licenses:

- `OFL-CormorantGaramond.txt`
- `OFL-Jost.txt`

Source SHA-256:

- Cormorant Garamond TTF: `b20b7d9626dd956b2c5e558692ad328b1f19e3275e2782db4fa07670d83f35e0`
- Jost TTF: `6343b70971000b04c5d401c96ae08ce371086135e999d5e1e1413039c0213076`

These fonts are bundled for this design review so screenshots and reviewers do not fall back to unrelated system type or require a network request. Production delivery still requires performance measurement, final subsetting and typography approval.

