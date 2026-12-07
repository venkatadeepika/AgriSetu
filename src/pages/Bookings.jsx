import { useCallback, useContext, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { LoginContext } from "../contexts/LoginContext";
import api, { errorMessage, rupees } from "../api";

export default function Bookings() {
  const { user, ready } = useContext(LoginContext);
  const [bookings, setBookings] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, total: 0, pages: 0 });
  const [page, setPage] = useState(1);
  const [tab, setTab] = useState("all");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get("/api/bookings", { params: { page } });
      setBookings(data.bookings);
      setPagination(data.pagination);
    } catch (failure) { setError(errorMessage(failure)); }
    finally { setLoading(false); }
  }, [page]);
  useEffect(() => { if (user) load(); }, [user, load]);
  async function act(booking, action) {
    setError(""); setNotice(""); setBusy(booking._id);
    try {
      await api.patch(`/api/bookings/${booking._id}`, { action });
      setNotice(`Booking ${action === "approve" ? "approved" : action === "reject" ? "rejected" : action === "cancel" ? "cancelled" : "completed"}.`);
      await load();
    } catch (failure) { setError(errorMessage(failure)); }
    finally { setBusy(""); }
  }
  if (!ready) return <main className="farm-shell">Checking your session...</main>;
  if (!user) return <main className="farm-shell empty-panel"><h1>Your farm work, organized.</h1><p>Sign in to manage rentals and owner approvals.</p><Link className="primary" to="/login">Sign in</Link></main>;
  const visible = bookings.filter((booking) => tab === "all" || (tab === "owner" ? booking.owner._id === user._id : booking.renter._id === user._id));
  const today = new Date().toISOString().slice(0, 10);
  return <main className="farm-shell">
    <section className="market-hero"><div><p className="eyebrow">YOUR FARM OPERATIONS</p><h1>Every booking. One place.</h1><p>Track rental requests, approve dates, and keep the work moving.</p></div><Link className="primary" to="/share">Explore equipment &rarr;</Link></section>
    <div className="summary-grid"><div><span>Bookings</span><strong>{pagination.total}</strong><p>Across your account</p></div><div><span>Awaiting approval</span><strong>{bookings.filter((booking) => booking.status === "requested").length}</strong><p>On this page</p></div><div><span>Confirmed rentals</span><strong>{bookings.filter((booking) => booking.status === "approved").length}</strong><p>On this page</p></div></div>
    <div className="booking-toolbar"><h2>Booking activity</h2><div className="tabs">{[["all", "All activity"], ["renter", "My rentals"], ["owner", "Owner inbox"]].map(([value, label]) => <button key={value} className={tab === value ? "selected" : ""} onClick={() => setTab(value)}>{label}</button>)}</div></div>
    {error && <div role="alert" className="notice error">{error} <button className="text-link" onClick={() => { setError(""); load(); }}>Refresh</button></div>}
    {notice && <p role="status" className="notice success">{notice}</p>}
    {loading ? <p role="status">Loading bookings...</p> : visible.length === 0 ? <div className="empty-panel"><h3>No bookings here yet</h3><p>Requests will appear here once you choose equipment and dates.</p></div> :
      <div className="booking-list">{visible.map((booking) => {
        const owner = booking.owner._id === user._id;
        const start = booking.startDate.slice(0, 10);
        const end = booking.endDate.slice(0, 10);
        return <article className="booking-row" key={booking._id}>
          <div><p className="eyebrow">{owner ? "INCOMING RENTAL REQUEST" : "YOUR EQUIPMENT RENTAL"}</p><h3><Link to={`/tool/${booking.tool}`}>{booking.toolName}</Link></h3><p className="muted">{owner ? `Renter: ${booking.renter.name}` : `Owner: ${booking.owner.name}`}</p><small>Ref. {booking._id.slice(-8)}</small></div>
          <div className="booking-dates"><strong>{start} &rarr; {end}</strong><p className="muted">Return date exclusive</p><strong>{rupees(booking.totalPaise)}</strong></div>
          <div><span className={`status-badge ${booking.status}`}>{booking.status}</span><div className="booking-actions">
            {owner && booking.status === "requested" && <><button disabled={Boolean(busy)} className="primary small" onClick={() => act(booking, "approve")}>Approve</button><button disabled={Boolean(busy)} className="secondary small" onClick={() => act(booking, "reject")}>Reject</button></>}
            {["requested", "approved"].includes(booking.status) && (booking.status !== "approved" || start > today) && <button disabled={Boolean(busy)} className="plain-button" onClick={() => act(booking, "cancel")}>Cancel</button>}
            {owner && booking.status === "approved" && end <= today && <button disabled={Boolean(busy)} className="primary small" onClick={() => act(booking, "complete")}>Mark returned</button>}
          </div></div>
        </article>;
      })}</div>}
    {pagination.pages > 1 && <div className="pagination"><button className="secondary small" disabled={page === 1 || loading} onClick={() => setPage(page - 1)}>Previous</button><span>Page {page} of {pagination.pages}</span><button className="secondary small" disabled={page >= pagination.pages || loading} onClick={() => setPage(page + 1)}>Next</button></div>}
  </main>;
}
