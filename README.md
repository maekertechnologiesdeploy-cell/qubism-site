# qubism-site

The web address `qubism.maekertechnologies.com`, served by Vercel. It holds whatever Qubism needs on a public web
address until Qubism has its own domain. The Maeker Technologies website is a separate repository and is not touched.

## What is here

- `.well-known/assetlinks.json`: Android's Digital Asset Links file. It tells Android that the Qubism app may
  - make and use **passkeys** for this address (`delegate_permission/common.get_login_creds`), which voters need to
    sign in on a real phone, and
  - open **links** on this address in the app (`delegate_permission/common.handle_all_urls`).
  Android only reads it at exactly `https://qubism.maekertechnologies.com/.well-known/assetlinks.json`.
- `.well-known/qubism-signing-keys.json`: the fingerprint of each Qubism server's signing keys (below).
- `privacy.html` and `delete-account.html`: the voter app's privacy policy and account-deletion page. Google Play
  links to both (`/privacy`, `/delete-account`). Their text is hand-edited: edit the words between `<main>` and
  `</main>` directly.
- The Qubism website (below): `index.html`, `technology.html`, `try.html`, `apps.html`, `verify.html`, `legal.html`, `404.html`.
- `vercel.json`: serves the two `.well-known` files as `application/json` with a short cache (the signing keys readable
  from any origin), and adds safety headers to everything, including a strict Content-Security-Policy.

## When to change `assetlinks.json`

Each entry names an app (its package name) and the SHA-256 fingerprints of the certificates that may sign it. An app
signed with any other key is refused.

| Situation | What to add |
| --- | --- |
| The first demo app, built on the demo laptop | `com.example.qubism_voter_app`, the laptop's debug key `71:65:...:A0:9E` |
| The app under its store name, signed with the upload key (2026-11-28) | `com.maekertechnologies.qubism`, upload key `1F:03:...:3E:09`, and the debug key for builds without it |
| The app gets its store name (for example `com.maekertechnologies.qubism`) | A second entry with that package name |
| The app is uploaded to Google Play | The **app signing key** fingerprint from Play Console (Setup, App signing) and the upload key's |

Keep the old entries until no phone runs the old app. A change is live a few minutes after it is pushed to `main`.

## The signing-key fingerprint (`qubism-signing-keys.json`)

`.well-known/qubism-signing-keys.json` holds, for each Qubism server, the fingerprint of the signing keys it publishes.
It is kept here because this address is served by Vercel, apart from the Qubism server: if the server were ever taken
over, it could hand out other keys with a result signed by them, and the fingerprint here would not match. The public
portal's **Check the count** reads this file and tells the verifier to accept only keys with this fingerprint.
`vercel.json` serves it as JSON, readable from any web page (`Access-Control-Allow-Origin: *`; it is public).

**When to change it:** whenever the server's published keys change: a key rotated, a key retired, a new signing purpose,
or a server set up again. The portal then says the keys "are not the ones expected" until this file is updated. Work out
the new value from a computer with the Qubism repository:

```
cd services/specialist/tally_coordinator
go run ./cmd/tally_verifier --api-base-url https://api.qubism.maekertechnologies.com --print-anchor
```

Put the printed 64 characters in `key_set_sha256`, set `published_on` to the day, and push to `main`. Check first that
the change of keys was intended: the value printed is whatever the server publishes now, which is the thing this file
exists to check.

## Moving to Qubism's own domain later

Put the same file on the new domain and change the server's passkey address (`QUBISM_APP_ACCOUNT_WEBAUTHN_RP_ID`).
Passkeys belong to a web address, so voters make a new one once.

## The website

Plain HTML, CSS and JavaScript with no build step: the `.html` files at the root are what Vercel serves, and a push to
`main` goes live a minute or two later. `cleanUrls` serves `technology.html` at `/technology`.

| Path | What it is |
| --- | --- |
| `partials/` | Pieces shared by several pages: the head, header and footer, the voter-app phone and steps |
| `tools/sync-partials.mjs` | Copies `partials/` into every page between `<!-- partial:NAME -->` markers. Run it after editing a partial |
| `assets/css/` | `tokens.css` (colours, type, spacing, and both themes) up to `components.css`; one stylesheet per page, or per home-page section, in `pages/` |
| `assets/js/boot.js`, `assets/js/chrome/theme-switch.js` | The light and dark themes. `boot.js` puts back the visitor's choice before the page paints; the switch in the header changes and saves it |
| `assets/js/site.js` | Starts what every page shares: header, menu, theme switch, the light on cards, reveal animations |
| `assets/js/home/`, `assets/js/voxel/` | The home page and its three.js cube stage (`assets/vendor/three`, MIT). `mesh-network.js` is the map and route behind the home page's mesh section (tested by `tests/mesh-network.test.mjs`), `mesh-map.js` draws it and `mesh-demo.js` plays it; `anchor-cube.js` turns the Privacy, Security, Transparency cube |
| `assets/js/crypto/`, `assets/js/demos/` | The four live demos on `/try` (behind "Try it yourself"): real ElGamal, Shamir sharing and SHA-256, run in the visitor's browser |
| `assets/js/scenes/`, `assets/css/pages/try-scenes.css`, `assets/css/scenes/` | The "How it works" videos on `/try`: eleven short scenes, drawn in SVG by script, each a few beats with a caption of a few words and real words in the picture, replaying by themselves. `scene-player.js` plays a scene (Stop / Play again), `scene-motion.js` holds the moves (glide, pop, draw, zoom, scramble text), `parts/` draws the phone, server, padlock, windows and the rest, and `library/` holds one file per scene. The first seven have "See the maths" under them, and every worked-example number there is recomputed by `tests/try-scenes.test.mjs`; the last four replay a live demo and switch to it with "Try it yourself" (`scene-trial.js`) |
| `assets/media/` | NASA's Earth at night (public domain), screenshots of the live portal and console, the share image |
| `tests/` | Unit tests for the demos and shapes, and `site-integrity.test.mjs` (below) |
| `tools/serve-local.mjs` | A local stand-in for Vercel: clean URLs, the `vercel.json` headers, the 404 page |

Before pushing:

```
node tools/sync-partials.mjs
node --test "tests/**/*.test.mjs"
node tools/serve-local.mjs          # then open http://127.0.0.1:4173
```

`site-integrity.test.mjs` fails if a `.well-known` file stops being valid or loses its headers, if a page has inline
script or style (the Content-Security-Policy would block it), loads anything from another site, links to a file that
does not exist, drops the legal links, falls out of step with `partials/`, or uses a word that claims more than the
project can stand behind (for example "certified" or "unhackable"). It also checks that `boot.js` and the theme switch
use the same saved-theme key.

### Themes

Light is the default and is designed first. Every colour that changes with the theme is a token: the dark set on
`:root, .theme-dark` in `tokens.css`, the light set on `:root:not([data-theme='dark'])`, which wins unless the visitor
chose dark (`boot.js` then puts `data-theme="dark"` on `<html>` before the page paints). A section with the class
`theme-dark` (the globe, the night video) stays dark in both themes. A page stylesheet that needs its own theme colour
declares it the same way, at the top of the file. Check a change in light first, then dark: the switch is the moon and
sun button in the header. The owner asked for no glow: no coloured blurred shadows, halos or glowing backgrounds.

The site sets no cookies and loads nothing from third parties; `legal.html` says so publicly, and the tests hold it to
that. Credits for the footage, map data, typefaces and three.js are on `legal.html`.
