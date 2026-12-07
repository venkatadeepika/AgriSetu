import { useContext, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { LoginContext } from "../contexts/LoginContext";
import api, { errorMessage } from "../api";

export default function ListingForm({ kind }) {
  const { user, ready } = useContext(LoginContext);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const navigate = useNavigate();
  const tools = kind === "tool";
  async function submit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true); setError("");
    try {
      const { data } = await api.post(`/api/${kind}`, form);
      navigate(`/${kind}/${data.listing._id}`);
    } catch (failure) { setError(errorMessage(failure)); }
    finally { setBusy(false); }
  }
  if (!ready) return <main className="farm-shell">Checking your session...</main>;
  if (!user) return <main className="farm-shell empty-panel">Please <Link className="text-link" to="/login">sign in</Link> to create a listing.</main>;
  return <main className="farm-shell editor-page">
    <p className="eyebrow">SHARE RESOURCES. BUILD COMMUNITY.</p><h1>{tools ? "List your equipment" : "List your harvest"}</h1>
    <p className="muted">Location comes from <Link className="text-link" to="/profile">your profile</Link>. Ownership is verified by the server.</p>
    {error && <p role="alert" className="notice error">{error}</p>}
    <form className="farm-form" onSubmit={submit}>
      <label>{tools ? "Equipment name" : "Crop name"}<input name="name" required maxLength={120} /></label>
      <label>Category<select name="type">{(tools ? ["Tractors", "Harvestor", "Plough", "Ripper Machine", "Thresher", "Seed Drill"] : ["Wheat", "Rice", "SugarCane", "Maize", "Cotton", "Soybean", "Millets", "Coffee"]).map((category) => <option key={category}>{category}</option>)}</select></label>
      <label>Description<textarea name="description" required maxLength={2000} /></label>
      <label>Price (INR per {tools ? "week" : "acre"})<input name="price" type="number" required min="1" max="10000000" step="0.01" /></label>
      <label>Photo (PNG, JPEG or WebP, up to 5 MB)<input name="file" type="file" required accept="image/png,image/jpeg,image/webp" /></label>
      <button className="primary" disabled={busy}>{busy ? "Publishing..." : "Publish listing"}</button>
    </form>
  </main>;
}
