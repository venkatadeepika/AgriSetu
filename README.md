# AgriSetu

The main goal of the project is to provide utilitarian services, which can make them more productive, like detecting diseases, and to create a platform where farmers can share their resources with their peers



## Screenshots

Full-page screenshots captured at a 1920px desktop viewport. Click an image to open it, then select **Raw** on GitHub to view it at full resolution.

### Home page

[![AgriSetu home page](docs/screenshots/home.png)](docs/screenshots/home.png)

### Disease detection

[![AgriSetu disease detection page](docs/screenshots/disease-detection.png)](docs/screenshots/disease-detection.png)

### Upload form with image preview

[![Leaf image upload page with sample preview](docs/screenshots/upload-form.png)](docs/screenshots/upload-form.png)

## Local Installation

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

