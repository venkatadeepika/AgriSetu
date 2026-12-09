# AgriSetu

The main goal of the project is to provide utilitarian services, which can make them more productive, like detecting diseases, and to create a platform where farmers can share their resources with their peers



## Screenshots

### Updated marketplace and booking workflow

Captured from the running local demo at a 1440px desktop viewport:

- [Server-filtered marketplace](docs/screenshots/marketplace-search.png)
- [Date selection and server-priced booking](docs/screenshots/equipment-booking.png)
- [Owner dashboard after approval](docs/screenshots/booking-dashboard.png)
- [Mobile marketplace at 390px](docs/screenshots/marketplace-mobile.png)

To refresh these captures while running the browser test:

```powershell
$env:CAPTURE_SCREENSHOTS="true"
npm run test:e2e
```

### Original application screens

Full-page screenshots captured at a 1920px desktop viewport. Click an image to open it, then select **Raw** on GitHub to view it at full resolution.

### Home page

[![AgriSetu home page](docs/screenshots/home.png)](docs/screenshots/home.png)

### Disease detection

[![AgriSetu disease detection page](docs/screenshots/disease-detection.png)](docs/screenshots/disease-detection.png)

### Upload form with image preview

[![Leaf image upload page with sample preview](docs/screenshots/upload-form.png)](docs/screenshots/upload-form.png)

## Local Installation

### New marketplace features

- **Secure equipment bookings:** Firebase ID tokens are verified on the API. Owners
  approve/reject requests; renters can cancel before pickup. Owners mark returned
  rentals complete. Only participants see booking history.
- **Conflict-safe reservations:** MongoDB transactions serialize booking mutations
  through the equipment document. Concurrent approvals cannot reserve overlapping
  date ranges. Idempotency keys protect request retries. Pricing is calculated and
  snapshotted on the server in integer paise.
- **Server-side search:** category, state, city, price and sorting filters,
  case-insensitive location indexes, bounded pagination (default 12, maximum 48),
  and separately cached image endpoints. No per-listing owner fetches.
- **Reproducible delivery:** container builds, integration/browser tests, benchmark,
  commit-tagged GHCR images, and an approval-gated SSH deployment workflow.

### Run the isolated demo (no Firebase credentials or installed MongoDB required)

Use Node 24.12 or newer within Node 24 LTS (required by the resolved Firebase
dependencies). CI reads `.nvmrc`, and both Node container stages use Node 24.
From the project root in PowerShell:

```powershell
npm ci
$env:REACT_APP_API_KEY="demo-local-key"
$env:REACT_APP_AUTH_DOMAIN="demo-agrisetu.firebaseapp.com"
$env:REACT_APP_PROJECT_ID="demo-agrisetu"
$env:REACT_APP_APP_ID="1:000000000:web:demo"
npm run build
npm run demo
```

Open http://127.0.0.1:4173/share. Sign in as the **demo renter**, request equipment
dates, then use **Switch demo account** to approve as the **demo owner**.
The demo binds only to loopback, uses random one-hour session tokens, and refuses
production mode. It starts a temporary MongoDB replica set; the first run downloads
a MongoDB executable. Its seeded listings and agricultural sample photo are
illustrative, not real equipment advertisements. Data resets on restart.
The demo does not run disease inference or collect payments.

### Tests and reproducible performance check

```powershell
npm run test:client
npm run test:server
npm run benchmark
npm run build
npx playwright install chromium
npm run test:e2e
```

Server tests use an isolated real MongoDB replica set, not mocked database writes.
They cover permissions, concurrent overlapping approvals, retry idempotency,
date boundaries, cancellation/completion, upload validation, indexed search and
pagination. The benchmark compares the same 12-item page with 16 KiB image fixtures
against metadata-only JSON and asserts greater than 90% JSON reduction. Separate
image downloads are excluded; the result is not a claim about total image traffic
or production latency. Browser tests check the renter-to-owner flow and absence
of per-listing user requests.

### Connect real services

The API now requires a **MongoDB replica set** (Atlas works) for booking transactions.
Set `MONGO_URL` and `FIREBASE_PROJECT_ID` in `server/.env`, and set the
`GOOGLE_APPLICATION_CREDENTIALS` environment variable to a private service-account
JSON path, or use your host's Application Default Credentials. Never commit that
file. Configure the matching Firebase web project in `.env.local`, enable phone
authentication, and authorize your development/production domains in Firebase.
The current phone workflow supports Indian (+91) numbers.

After backing up an existing database, run `npm run migrate:listings` once to
backfill listing locations and create search indexes. No records are deleted.
Legacy users are linked only after verification of their existing phone number.
Then run `npm run server` and `npm start` in separate terminals.

### Container setup and deployment

Install Docker with Compose. Copy `deploy/.env.example` to `deploy/.env` and fill
in the Firebase web configuration and the absolute path to your private Firebase
service-account JSON. The service-account file must be readable by the API
container's non-root `node` user.

```powershell
docker compose --env-file deploy\.env up --build -d --wait
```

Open http://localhost:8080. MongoDB data persists in the `mongo-data` volume;
neither MongoDB nor the API exposes a host port. This local reference database has
no database authentication and must not be exposed outside the private Compose
network. Use an authenticated managed replica set for production.
The existing Python inference service remains separately operated: Nginx forwards
`/predict` to `ML_UPSTREAM`, defaulting to port 5000 on the host. Start/configure
that service separately if you need disease detection.

For GitHub:

1. Push this repository to your GitHub project. The **Test and publish** workflow
   runs client/API/browser tests, the benchmark and Docker builds on pull requests.
2. Set repository variables `FIREBASE_API_KEY`, `FIREBASE_AUTH_DOMAIN`,
   `FIREBASE_PROJECT_ID`, `FIREBASE_APP_ID`. A successful push to `main`/`master`
   then publishes `ghcr.io/<lowercase-owner/repository>-api:<commit-sha>` and
   `-web:<commit-sha>`. Firebase web values are public build configuration, not
   service-account credentials. Publishing is skipped until configured.
3. Prepare a Linux Docker host with a protected deployment directory,
   `release.env` based on `deploy/.env.example` (Linux absolute paths), and an
   authenticated MongoDB replica-set URI in `MONGO_URL`. Set `IMAGE_PREFIX` to
   lowercase `owner/repository`. Authenticate the host to GHCR if packages are
   private. Keep secrets only on the host or in a secret manager.
4. Configure a GitHub **production** environment with required reviewers and
   secrets `DEPLOY_HOST`, `DEPLOY_USER`, `DEPLOY_PATH`, `DEPLOY_SSH_KEY`, and
   `DEPLOY_KNOWN_HOSTS` (a host key independently verified by the operator).
5. Dispatch **Deploy tested images** with a full commit SHA. It verifies a
   successful push pipeline, deploys that SHA, and waits for healthy containers.
   Put an HTTPS reverse proxy in front of loopback port 8080. Configure database
   backups and monitoring before serving real users.

To roll back, dispatch deployment again with a previously successful SHA.
No cloud resources, packages, or remote deployments are created by local commands.
The deployment workflows require your GitHub configuration and Docker host.

### Booking API contract

Send `Authorization: Bearer <Firebase-ID-token>` on private endpoints.

- `GET /api/me`: verified profile.
- `POST /api/tool` and `/api/crop`: authenticated multipart listing creation.
- `GET /api/tool` and `/api/crop`: public search; parameters `type`, `city`, `state`,
  `minPrice`, `maxPrice`, `sort` (`newest`, `priceAsc`, `priceDesc`), `page`, `limit`.
  Equipment search also accepts paired `availableFrom`/`availableTo` date filters,
  excluding overlapping approved rentals. `GET /api/tool/:id/availability` exposes
  only the next 100 approved date ranges, never renter identities.
  Responses include `savedTools`/`savedCrops`, `imageUrl`, and `pagination`.
- `GET /api/tool/:id` (or `/api/crop/:id`): public listing detail.
- `POST /api/bookings`: `{toolId, startDate, endDate}` plus an `Idempotency-Key`
  header. Dates are UTC `YYYY-MM-DD`; return is exclusive; duration is 1-90 days.
  Daily rate is weekly INR price converted to paise, divided by seven and rounded
  once; total is the snapshotted daily rate times rental days.
- `GET /api/bookings?page=1`: participant-only history, 20 per page.
- `PATCH /api/bookings/:id`: `{action: "approve"|"reject"|"cancel"|"complete"}`.
  Approval/rejection/completion are owner-only. Cancellation is participant-only
  and cannot interrupt a started approved rental. Completion requires the return
  date to have arrived.
- `DELETE /api/tool?_id=...` (or crop): owner-only. Equipment with unresolved
  requests or approved bookings cannot be deleted.

Pending requests do not reserve equipment; approval does. Terminal bookings
cannot be reopened. The obsolete `POST /api/order` responds with HTTP 410 rather
than performing the former incomplete sale update. Crop listings remain a
contact-the-grower flow, not online checkout.

1. Clone the repository.

2. If you are using nvm, run `nvm use` to use the version of Node from the .nvmrc file.

3. Install dependencies: `npm install`.

   Copy the root `.env.example` to `.env.local` and fill in your own Firebase web app configuration from Firebase Console > Project settings > Your apps. Restart the frontend after changing these settings.

4. The backend dependencies are included in the root `package.json` and are installed by step 3. Copy `server/.env.example` to `server/.env` and set `MONGO_URL` to a reachable MongoDB connection string.

5. `cd flask` and create a virtual evironment with the help of this command `virtualenv venv`.

6. `source venv/bin/activate` this will activate virtual environment.

7. Install dependencies `pip install flask torch torchvision`

8. Start up the flask using the command `python app.py` in */flask*.

9. Start up the server using the command `node main` in */server*.

10. Start up the client app using `npm start` from root.

### Windows (PowerShell)

Use separate terminals for the three services. From the project root:

```powershell
npm install
Copy-Item .env.example .env.local
Copy-Item server\.env.example server\.env
python -m venv flask\venv
.\flask\venv\Scripts\python.exe -m pip install flask pillow numpy
.\flask\venv\Scripts\python.exe -m pip install torch torchvision --index-url https://download.pytorch.org/whl/cpu
```

The PyTorch wheels in `flask/requirements.txt` are for Python 3.6 on Linux, so use the commands above on Windows.

Start disease detection:

```powershell
cd flask
.\venv\Scripts\python.exe app.py
```

Start the backend (after configuring `server/.env`):

```powershell
cd server
node main
```

Start the frontend from the project root:

```powershell
npm start
```

Open http://localhost:3000. The frontend proxies API requests to port 6000 and disease detection requests to port 5000. Selling and sharing require a working MongoDB connection.

## Firebase configuration and security

The frontend requires `REACT_APP_API_KEY`, `REACT_APP_AUTH_DOMAIN`, `REACT_APP_PROJECT_ID`, and `REACT_APP_APP_ID`. The remaining values in `.env.example` are optional. Use your own Firebase project; no working credentials are supplied in the repository.

Local environment files are ignored by Git. Firebase web configuration is still visible in the browser bundle: environment variables are not a way to hide frontend secrets. Never place server credentials in `REACT_APP_*` variables.

Restrict the Google API key to the APIs required by Firebase and apply supported application restrictions. Protect Firebase data with Security Rules and authentication; consider App Check for supported services.

If GitHub reports an exposed key, inspect the alert and key usage. The key owner must restrict, rotate, or revoke it as appropriate. Removing a key from current source does not remove it from Git history or invalidate it. History cleanup requires coordination with collaborators and does not replace revocation.

## Description about folders

1. `flask` folder contains model and plant disease detection code

2. `server` folder contains `mongodb` database for sell and share features of our application

3. `src` folder contains user interface of our application


## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

