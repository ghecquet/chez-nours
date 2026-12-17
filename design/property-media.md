# Chez Nours property media

The landing page and the full-site preview share the daylight photos in `booking/public/assets/property/daylight/`. The property owner supplied the edited, unmarked JPEGs in `Photos retouchees Airbnb`. Record the original photographer and publication rights before release.

| Rendition | Source photo | What it shows |
| --- | --- | --- |
| `salon` | `IMG_6945` | Living room cover with the sofa, chairs and tables. |
| `salon-canape` | `IMG_6939` | Sofa and coffee tables by the windows. |
| `salon-decoration` | `IMG_6944` | Sofa cushions and framed illustrations. |
| `cuisine` | `IMG_6948` | Open kitchen with a set table. |
| `cuisine-repas` | `IMG_6954` | Dining area and stairs. |
| `chambre` | `IMG_6965` | Main bedroom with the double bed and fireplace. |
| `chambre-fenetres` | `IMG_6964` | Armchairs by the bedroom windows. |
| `chambre-lit` | `IMG_6918` | Double bed and reading lights. |
| `chambre-cheminee` | `IMG_6966` | Bedroom fireplace and round mirror. |
| `enfants-lits` | `IMG_6968` | Children’s bunk beds. |
| `enfants-lit-haut` | `IMG_6926` | Upper bunk under the ceiling beams. |
| `salle-de-bains` | `IMG_6914` | Bathroom vanity and illuminated mirror. |
| `facade` | `IMG_6976` | Street view of the façade. |
| `divers-echecs` | `IMG_6957` | Chess set on a coffee table. |
| `divers-cafe` | `IMG_6950` | Coffee machine and kettle. |
| `divers-bibliotheque` | `IMG_6922` | Bookshelf. |

The photos use sRGB WebP at 480, 800 and 1120 pixels wide. The full-width preview cover also has a 1600-pixel version. The gallery preserves the source aspect ratios and loads its images lazily. The cover has high fetch priority.

The full silent tour, `duplex-tour-20261217.mp4`, uses the complete owner-supplied `video-logement.mp4` (197.37 seconds). It is encoded as H.264, CRF 26, yuv420p at 576 × 1024, with the audio track removed. MP4 fast-start metadata allows progressive playback before the download completes; the booking server supports byte-range requests for seeking. The poster uses the frame at 0:05. Both pages use versioned media URLs to avoid replaying the previous cached excerpt. The player keeps `preload="none"` so the full tour does not compete with photos during page load.

The landing page uses French. The full-site preview has French, English and Spanish captions, text alternatives and a text description of the silent tour.
