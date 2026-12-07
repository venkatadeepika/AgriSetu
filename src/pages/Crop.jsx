import { useContext, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { LoginContext } from "../contexts/LoginContext";
import api, { errorMessage, rupees } from "../api";

export default function Crop() {
  const { id } = useParams();
  const { user } = useContext(LoginContext);
  const [crop, setCrop] = useState(null);
  const [number, setNumber] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const { data } = await api.get(`/api/crop/${id}`);
        if (!active) return;
        setCrop(data.listing);
        if (user) {
          const response = await api.get("/api/user", { params: { _id: data.listing.owner } });
          if (active) setNumber(String(response.data.savedUser.number));
        }
      } catch (failure) { if (active) setError(errorMessage(failure)); }
    }
    load();
    return () => { active = false; };
  }, [id, user]);
  return <main className="farm-shell"><Link className="back-link" to="/sell">&larr; Back to crops</Link>
    {error && <p role="alert" className="notice error">{error}</p>}
    {crop ? <div className="detail-layout"><section><div className="detail-photo"><img src={crop.imageUrl} alt={crop.name || crop.type} /></div><p className="eyebrow">{crop.city}, {crop.state}</p><h1>{crop.name || crop.type}</h1><p className="detail-description">{crop.description}</p></section><aside className="booking-panel"><h2>Contact the grower</h2><p className="rental-price">{rupees(crop.price * 100)}<span> / acre</span></p>{user && number ? <a className="primary full" href={`tel:+91${number}`}>Call +91 {number}</a> : <Link className="primary full" to="/login">Sign in to contact</Link>}<p className="muted">Crop sales are arranged directly with the grower. Online checkout is not offered.</p></aside></div> : <p role="status">{error ? "Crop could not be loaded." : "Loading crop..."}</p>}
  </main>;
}
