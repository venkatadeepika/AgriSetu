import { useContext, useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { LoginContext } from "../contexts/LoginContext";
import api, { errorMessage, rupees } from "../api";

export default function Tool() {
  const { id } = useParams();
  const { user, ready } = useContext(LoginContext);
  const [tool, setTool] = useState(null);
  const [availability, setAvailability] = useState(null);
  const [dates, setDates] = useState({ startDate: "", endDate: "" });
  const [error, setError] = useState("");
  const [booking, setBooking] = useState(null);
  const [busy, setBusy] = useState(false);
  const key = useRef(null);
  useEffect(() => {
    let active = true;
    Promise.all([api.get(`/api/tool/${id}`), api.get(`/api/tool/${id}/availability`)]).then(([detail, schedule]) => {
      if (active) { setTool(detail.data.listing); setAvailability(schedule.data); }
    })
      .catch((failure) => { if (active) setError(errorMessage(failure)); });
    return () => { active = false; };
  }, [id]);
  const days = (new Date(dates.endDate) - new Date(dates.startDate)) / 86400000;
  const dailyRate = tool ? Math.max(1, Math.round(tool.price * 100 / 7)) : 0;
  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    if (!key.current) key.current = crypto.randomUUID();
    try {
      const { data } = await api.post("/api/bookings", { toolId: id, ...dates }, { headers: { "Idempotency-Key": key.current } });
      setBooking(data.booking);
    } catch (failure) { setError(errorMessage(failure)); }
    finally { setBusy(false); }
  }
  return <main className="farm-shell">
    <Link className="back-link" to="/share">&larr; Back to equipment</Link>
    {error && <p role="alert" className="notice error">{error}</p>}
    {!tool ? <p role="status">{error ? "Equipment could not be loaded." : "Loading equipment..."}</p> :
      <div className="detail-layout">
        <section><div className="detail-photo"><img src={tool.imageUrl} alt={tool.name || tool.type} /><span className="category-chip">{tool.type}</span></div>
          <p className="eyebrow">{tool.city}, {tool.state}</p><h1>{tool.name || tool.type}</h1><p className="detail-description">{tool.description}</p>
          <div className="feature-strip"><span>Owner approval required</span><span>Daily pricing</span><span>Conflict-checked dates</span></div>
          {availability && <div className="notice"><strong>Upcoming approved rentals</strong>{availability.reservations.length === 0 ? <p>No approved reservations yet.</p> : <ul>{availability.reservations.map((range) => <li key={range.startDate}>{range.startDate.slice(0, 10)} &rarr; {range.endDate.slice(0, 10)} (exclusive)</li>)}</ul>}{availability.limited && <p>Showing the next 100 reservations.</p>}<p>Dates are checked again when you request and when the owner approves.</p></div>}
        </section>
        <aside className="booking-panel"><p className="eyebrow">PLAN YOUR NEXT FARM JOB</p><h2>Request this equipment</h2>
          <p className="rental-price">{rupees(dailyRate)}<span> / day</span></p><p className="muted">Based on {rupees(tool.price * 100)} per week.</p>
          {booking ? <div className="notice success" role="status"><strong>Booking requested</strong><p>Your request is awaiting owner approval.</p><p>Total: {rupees(booking.totalPaise)}</p><Link className="text-link" to="/bookings">Track your booking &rarr;</Link></div> :
            !ready ? <p>Checking your session...</p> : !user ? <div className="notice">Sign in to choose dates and request a rental.<Link className="primary full" to="/login">Sign in to book</Link></div> :
              String(user._id) === String(tool.owner) ? <div className="notice">This is your equipment. Manage requests in <Link className="text-link" to="/bookings">your owner inbox</Link>.</div> :
                <form className="farm-form" onSubmit={submit}>
                  <label>Pickup date<input required type="date" min={new Date().toISOString().slice(0, 10)} value={dates.startDate} onChange={(event) => { setDates({ ...dates, startDate: event.target.value }); key.current = null; }} /></label>
                  <label>Return date<input required type="date" min={dates.startDate || new Date().toISOString().slice(0, 10)} value={dates.endDate} onChange={(event) => { setDates({ ...dates, endDate: event.target.value }); key.current = null; }} /></label>
                  <p className="muted">Return date is exclusive. Rentals are 1-90 days. Dates use UTC calendar days.</p>
                  {days > 0 && days <= 90 && <div className="price-summary"><span>{days} days &times; {rupees(dailyRate)}</span><strong>{rupees(days * dailyRate)}</strong></div>}
                  <button disabled={busy || !(days > 0 && days <= 90)} className="primary">{busy ? "Sending request..." : "Request booking"}</button>
                  <p className="muted">No payment is collected. Your booking is confirmed only when the owner approves it.</p>
                </form>}
        </aside>
      </div>}
  </main>;
}
