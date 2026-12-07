import { useState, useContext, useRef, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { RecaptchaVerifier, signInWithPhoneNumber } from "firebase/auth";
import { authentication } from "../firebase";
import { LoginContext } from "../contexts/LoginContext";
import { errorMessage } from "../api";

export default function Login() {
  const { demo, ready, loginDemo, refreshUser, error: sessionError } = useContext(LoginContext);
  const [number, setNumber] = useState("");
  const [otp, setOtp] = useState("");
  const [confirmation, setConfirmation] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const verifier = useRef(null);
  const navigate = useNavigate();
  useEffect(() => () => verifier.current?.clear(), []);

  async function perform(action) {
    setBusy(true);
    setError("");
    try { await action(); } catch (failure) { setError(errorMessage(failure)); }
    finally { setBusy(false); }
  }
  async function sendOtp(event) {
    event.preventDefault();
    await perform(async () => {
      if (!/^\d{10}$/.test(number)) throw new Error("Enter a 10-digit Indian phone number.");
      if (!verifier.current) verifier.current = new RecaptchaVerifier("recaptcha-container", { size: "invisible" }, authentication);
      setConfirmation(await signInWithPhoneNumber(authentication, `+91${number}`, verifier.current));
    });
  }
  async function verify(event) {
    event.preventDefault();
    await perform(async () => {
      await confirmation.confirm(otp);
      await refreshUser();
      navigate("/share");
    });
  }
  return (
    <main className="farm-shell auth-page">
      <Link to="/share" className="back-link">AGRISETU / MARKETPLACE</Link>
      <div className="auth-card">
        <p className="eyebrow">GROW MORE. SHARE MORE.</p>
        <h1>Welcome to AgriSetu</h1>
        <p className="muted">Rent the right equipment. Put your farm first.</p>
        {(error || sessionError) && <p role="alert" className="notice error">{error || sessionError}</p>}
        {!ready ? <p role="status">Connecting to the API...</p> : demo ? <>
          <div className="notice"><strong>Local demo workspace</strong><br />Temporary sample data. No SMS, payments, or real farmer accounts. Sessions expire after one hour.</div>
          <button disabled={busy} className="primary full" onClick={() => perform(async () => { await loginDemo("renter"); navigate("/share"); })}>Continue as demo renter</button>
          <button disabled={busy} className="secondary full" onClick={() => perform(async () => { await loginDemo("owner"); navigate("/bookings"); })}>Continue as demo owner</button>
        </> : <form onSubmit={confirmation ? verify : sendOtp} className="farm-form">
          <label>Phone number (+91)<input required inputMode="numeric" pattern="[0-9]{10}" value={number} onChange={(event) => setNumber(event.target.value)} disabled={Boolean(confirmation)} /></label>
          {confirmation && <label>Verification code<input required inputMode="numeric" value={otp} onChange={(event) => setOtp(event.target.value)} /></label>}
          <button className="primary" disabled={busy}>{busy ? "Please wait..." : confirmation ? "Verify and sign in" : "Send verification code"}</button>
          <div id="recaptcha-container" />
        </form>}
        <Link className="text-link" to="/share">Browse equipment without signing in</Link>
      </div>
    </main>
  );
}
