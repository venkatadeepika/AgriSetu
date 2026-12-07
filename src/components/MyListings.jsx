import { useCallback, useContext, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { LoginContext } from "../contexts/LoginContext";
import api, { errorMessage, rupees } from "../api";

export default function MyListings({ kind }) {
  const { user, ready } = useContext(LoginContext);
  const [items, setItems] = useState([]);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(0);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const { data } = await api.get(`/api/${kind}`, { params: { owner: user._id, page, limit: 6 } });
      setItems(data[kind === "tool" ? "savedTools" : "savedCrops"]);
      setPages(data.pagination.pages);
    } catch (failure) { setError(errorMessage(failure)); }
    finally { setLoading(false); }
  }, [kind, user, page]);
  useEffect(() => { load(); }, [load]);
  async function remove(item) {
    if (!window.confirm(`Delete "${item.name || item.type}"?`)) return;
    setBusy(item._id); setError("");
    try {
      await api.delete(`/api/${kind}`, { params: { _id: item._id } });
      if (items.length === 1 && page > 1) setPage(page - 1);
      else await load();
    } catch (failure) { setError(errorMessage(failure)); }
    finally { setBusy(""); }
  }
  if (!ready) return <main className="farm-shell">Checking your session...</main>;
  if (!user) return <main className="farm-shell empty-panel"><Link className="text-link" to="/login">Sign in</Link> to manage your listings.</main>;
  return <main className="farm-shell"><h1>My {kind === "tool" ? "equipment" : "crops"}</h1>
    {error && <p role="alert" className="notice error">{error}</p>}
    {loading ? <p role="status">Loading your listings...</p> : items.length === 0 ? <p>No listings yet.</p> :
      <div className="market-grid">{items.map((item) => <article className="listing-card" key={item._id}><Link className="listing-photo" to={`/${kind}/${item._id}`}><img src={item.imageUrl} alt={item.name || item.type} /></Link><div className="listing-body"><h3>{item.name || item.type}</h3><p className="muted">{rupees(item.price * 100)}</p><button disabled={Boolean(busy)} className="secondary small" onClick={() => remove(item)}>Delete listing</button></div></article>)}</div>}
    {pages > 1 && <div className="pagination"><button className="secondary small" disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</button><span>Page {page} of {pages}</span><button className="secondary small" disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</button></div>}
  </main>;
}
