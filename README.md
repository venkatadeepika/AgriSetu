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

## Description about folders

1. `flask` folder contains model and plant disease detection code

2. `server` folder contains `mongodb` database for sell and share features of our application

3. `src` folder contains user interface of our application


## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

