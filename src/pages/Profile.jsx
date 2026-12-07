import { useContext, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { LoginContext } from "../contexts/LoginContext";
import api, { errorMessage } from "../api";

export default function Profile() {
  const { user, ready, refreshUser } = useContext(LoginContext);
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (user) { setCity(user.city || ""); setState(user.state || ""); } }, [user]);
  async function submit(event) {
    event.preventDefault();
    setBusy(true); setError(""); setNotice("");
    try {
      await api.put("/api/user", { city, state });
      await refreshUser();
      setNotice("Location updated, including your existing listings.");
    } catch (failure) { setError(errorMessage(failure)); }
    finally { setBusy(false); }
  }
  if (!ready) return <main className="farm-shell">Checking your session...</main>;
  if (!user) return <main className="farm-shell empty-panel"><Link to="/login" className="text-link">Sign in</Link> to manage your profile.</main>;
  return <main className="farm-shell editor-page"><p className="eyebrow">YOUR ACCOUNT</p><h1>Farm profile</h1>
    <div className="feature-strip"><Link className="secondary" to="/mytools">My equipment</Link><Link className="secondary" to="/mycrops">My crops</Link><Link className="secondary" to="/bookings">My bookings</Link></div>
    {error && <p role="alert" className="notice error">{error}</p>}{notice && <p role="status" className="notice success">{notice}</p>}
    <form onSubmit={submit} className="farm-form"><label>Verified phone number<input disabled value={user.phoneNumber} /></label><label>State<input required maxLength={80} value={state} onChange={(event) => setState(event.target.value)} /></label><label>City<input required maxLength={80} value={city} onChange={(event) => setCity(event.target.value)} /></label><button className="primary" disabled={busy}>{busy ? "Saving..." : "Update location"}</button></form>
  </main>;
}
