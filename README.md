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
- `vercel.json`: serves the file as `application/json` with a short cache, and adds two safety headers.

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

## Moving to Qubism's own domain later

Put the same file on the new domain and change the server's passkey address (`QUBISM_APP_ACCOUNT_WEBAUTHN_RP_ID`).
Passkeys belong to a web address, so voters make a new one once.
