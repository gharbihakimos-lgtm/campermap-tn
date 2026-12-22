# Configuration

Copy `.env.example` to `.env` for local development. The server loads `.env` at startup; Vite reads the `VITE_` variables when building the web app.

## Google sign-in

Create a Google OAuth **Web application** client ID and set that same client ID in both `VITE_GOOGLE_WEB_CLIENT_ID` and `GOOGLE_CLIENT_ID`. The server verifies each Google ID token against `GOOGLE_CLIENT_ID` before creating a session. Android sign-in also uses the web client ID; register the Android app separately in Google Cloud with package name `tn.campermap.app` and the SHA-1 fingerprints for each signing certificate used in testing and Play releases.

Google sign-in stays hidden until the web client ID is configured in the frontend build.

## SQLite persistence on Render

The API uses `DATABASE_PATH` when set and otherwise stores SQLite under the project `data` directory. Render's service filesystem is ephemeral by default. To preserve SQLite data, attach a persistent disk to the web service in Render, mount it at `/var/data`, then set `DATABASE_PATH=/var/data/campermap.sqlite`. Copy the existing database to the mounted path before switching `DATABASE_PATH`; otherwise the app will initialize a new, empty database. Render persistent disks require a paid service and limit the service to one instance; leave `DATABASE_PATH` unset until the disk is attached.

## Android release signing

Set `ANDROID_KEYSTORE_PATH`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, and `ANDROID_KEY_PASSWORD` in the release build environment. The Gradle file no longer contains signing credentials.

## Android hosted interface

Set `CAPACITOR_SERVER_URL=https://campermap-tn.onrender.com` when syncing/building Android to load the interface from the deployed site. Web interface changes then appear without a Play Store update. This requires an internet connection and the Render service to be awake. Leave the variable unset for a bundled, offline-capable interface.
