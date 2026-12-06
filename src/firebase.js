import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";

const firebaseConfig = {
  apiKey: process.env.REACT_APP_API_KEY,
  authDomain: process.env.REACT_APP_AUTH_DOMAIN,
  projectId: process.env.REACT_APP_PROJECT_ID,
  storageBucket: process.env.REACT_APP_STORAGE_BUCKET,
  messagingSenderId: process.env.REACT_APP_MESSAGING_SENDER_ID,
  appId: process.env.REACT_APP_APP_ID,
  measurementId: process.env.REACT_APP_MEASUREMENT_ID,
};

const requiredVariables = {
  apiKey: "REACT_APP_API_KEY",
  authDomain: "REACT_APP_AUTH_DOMAIN",
  projectId: "REACT_APP_PROJECT_ID",
  appId: "REACT_APP_APP_ID",
};

const missingVariables = Object.entries(requiredVariables)
  .filter(([key]) => !firebaseConfig[key]?.trim())
  .map(([, variable]) => variable);

if (missingVariables.length > 0) {
  throw new Error(
    `Missing Firebase configuration: ${missingVariables.join(", ")}. Copy .env.example to .env.local, fill in your Firebase web app settings, and restart the frontend.`
  );
}

const app = initializeApp(firebaseConfig);
export const authentication = getAuth(app);
