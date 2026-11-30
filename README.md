# qubism-site

The web address `qubism.maekertechnologies.com`, served by Vercel. It holds whatever Qubism needs on a public web
address until Qubism has its own domain. The Maeker Technologies website is a separate repository and is not touched.

## What is here

- `.well-known/assetlinks.json`: Android's Digital Asset Links file. It tells Android that the Qubism app may
  - make and use **passkeys** for this address (`delegate_permission/common.get_login_creds`), which voters need to
    sign in on a real phone, and
  - open **links** on this address in the app (`delegate_permission/common.handle_all_urls`).
  Android only reads it at exactly `https://qubism.maekertechnologies.com/.well-known/assetlinks.json`.
- `index.html`: a short front page.
- `.well-known/qubism-signing-keys.json`: the fingerprint of each Qubism server's signing keys (below).
- `vercel.json`: serves both files as `application/json` with a short cache, and adds two safety headers.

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
