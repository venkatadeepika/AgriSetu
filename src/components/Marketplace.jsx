import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api, { errorMessage, rupees } from "../api";

const empty = { type: "", state: "", city: "", minPrice: "", maxPrice: "", availableFrom: "", availableTo: "", sort: "newest" };
const categories = {
  tool: ["Tractors", "Harvestor", "Plough", "Ripper Machine", "Thresher", "Seed Drill"],
  crop: ["Wheat", "Rice", "SugarCane", "Maize", "Cotton", "Soybean", "Millets", "Coffee"]
};

export default function Marketplace({ kind }) {
  const tools = kind === "tool";
  const [draft, setDraft] = useState(empty);
  const [query, setQuery] = useState(empty);
  const [page, setPage] = useState(1);
  const [result, setResult] = useState({ items: [], total: 0, pages: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [timing, setTiming] = useState("");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    api.get(`/api/${kind}`, {
      params: { ...Object.fromEntries(Object.entries(query).filter(([, value]) => value !== "")), page, limit: 6 },
      signal: controller.signal
    }).then(({ data, headers }) => {
      setResult({ items: data[tools ? "savedTools" : "savedCrops"], ...data.pagination });
      setTiming(headers["server-timing"]?.match(/dur=([\d.]+)/)?.[1] || "");
    }).catch((failure) => {
      if (failure.code !== "ERR_CANCELED") setError(errorMessage(failure));
    }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [kind, tools, query, page, attempt]);
  function field(key) {
    return { value: draft[key], onChange: (event) => setDraft({ ...draft, [key]: event.target.value }) };
  }
  return <main className="farm-shell">
    <section className="market-hero">
      <div><p className="eyebrow">THE FARMER-TO-FARMER MARKETPLACE</p>
        <h1>{tools ? "Big work. Shared resources." : "Good harvests. Better connections."}</h1>
        <p>{tools ? "Find equipment nearby. Choose your dates. Grow together." : "Discover crops from growers in your community."}</p>
      </div>
      <Link className="primary" to={tools ? "/lend" : "/lend2"}>+ {tools ? "List equipment" : "List a crop"}</Link>
    </section>
    <div className="market-layout">
      <aside className="filter-panel">
        <div className="section-heading"><h2>Find your match</h2><span className="dot-label">LIVE SEARCH</span></div>
        <form className="farm-form" onSubmit={(event) => { event.preventDefault(); setPage(1); setQuery({ ...draft }); }}>
          <label>Category<select {...field("type")}><option value="">All categories</option>{categories[kind].map((category) => <option key={category}>{category}</option>)}</select></label>
          <label>State<input placeholder="e.g. Maharashtra" maxLength={80} {...field("state")} /></label>
          <label>City<input placeholder="e.g. Pune" maxLength={80} {...field("city")} /></label>
          {tools && <><label>Available from<input type="date" min={new Date().toISOString().slice(0, 10)} {...field("availableFrom")} required={Boolean(draft.availableTo)} /></label><label>Return by<input type="date" min={draft.availableFrom || new Date().toISOString().slice(0, 10)} {...field("availableTo")} required={Boolean(draft.availableFrom)} /></label></>}
          <div className="two-fields">
            <label>Min price<input type="number" min="0" step="0.01" placeholder="INR" {...field("minPrice")} /></label>
            <label>Max price<input type="number" min="0" step="0.01" placeholder="INR" {...field("maxPrice")} /></label>
          </div>
          <label>Sort by<select {...field("sort")}><option value="newest">Recently listed</option><option value="priceAsc">Price: low to high</option><option value="priceDesc">Price: high to low</option></select></label>
          <button className="primary">Apply filters</button>
          <button type="button" className="plain-button" onClick={() => { setDraft(empty); setQuery({ ...empty }); setPage(1); }}>Reset filters</button>
        </form>
        <div className="filter-note"><strong>Local connections, less effort.</strong><p>Filters run on the server. Photos load separately to keep browsing lightweight.</p></div>
      </aside>
      <section aria-label={tools ? "Equipment listings" : "Crop listings"}>
        <div className="results-heading"><div><h2>{tools ? "Explore equipment" : "Fresh from the farm"}</h2><p className="muted" role="status">{loading ? "Finding listings..." : `${result.total} listings${query.city ? ` in ${query.city}` : " across your community"}`}</p></div>
          <span className="search-metric">{timing && `${timing} ms / `}server search</span>
        </div>
        {error ? <div role="alert" className="notice error">{error} <button className="text-link" onClick={() => setAttempt(attempt + 1)}>Retry</button></div> :
          loading ? <div className="empty-panel" role="status">Loading marketplace...</div> : result.items.length === 0 ? <div className="empty-panel">No listings match these filters. Try another location or price.</div> :
            <div className="market-grid">{result.items.map((item) => <article className="listing-card" key={item._id}>
              <Link to={`/${kind}/${item._id}`} className="listing-photo"><img src={item.imageUrl} alt={item.name || item.type} loading="lazy" /><span className="category-chip">{item.type}</span></Link>
              <div className="listing-body"><p className="location">{item.city || "Location not set"}{item.state ? `, ${item.state}` : ""}</p><h3><Link to={`/${kind}/${item._id}`}>{item.name || item.type}</Link></h3><p className="listing-description">{item.description}</p>
                <div className="card-bottom"><p><strong>{rupees(item.price * 100)}</strong><span> / {tools ? "week" : "acre"}</span></p><Link className="card-link" to={`/${kind}/${item._id}`}>{tools ? "View & book" : "View crop"} &rarr;</Link></div>
              </div>
            </article>)}</div>}
        {!loading && !error && result.pages > 0 && <div className="pagination">
          <button className="secondary small" disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</button>
          <span>Page {page} of {result.pages}</span>
          <button className="secondary small" disabled={page >= result.pages} onClick={() => setPage(page + 1)}>Next</button>
        </div>}
      </section>
    </div>
  </main>;
}
