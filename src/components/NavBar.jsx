import { useContext, useState } from "react";
import { Link, NavLink, Outlet } from "react-router-dom";
import { LoginContext } from "../contexts/LoginContext";
import { errorMessage } from "../api";

export default function NavBar() {
  const { user, demo, logout, error: sessionError } = useContext(LoginContext);
  const [error, setError] = useState("");
  return <>
    <header className="farm-nav">
      <Link to="/" className="brand"><span className="brand-icon">A</span>AgriSetu<span className="brand-dot">.</span></Link>
      <nav aria-label="Main navigation">
        <NavLink to="/share">Equipment</NavLink>
        <NavLink to="/sell">Crops</NavLink>
        <NavLink to="/detect">Plant health</NavLink>
        <NavLink to="/bookings">Bookings</NavLink>
      </nav>
      <div className="nav-account">{user ? <>
        <Link to="/profile">{demo ? user.name : "My profile"}</Link>
        <button className="secondary small" onClick={async () => { try { await logout(); } catch (failure) { setError(errorMessage(failure)); } }}>Sign out</button>
      </> : <Link to="/login" className="primary small">Sign in</Link>}</div>
    </header>
    {demo && <div className="demo-banner">LOCAL DEMO <span>Isolated sample data / no real SMS or payments</span><Link to="/login">Switch demo account</Link></div>}
    {(error || sessionError) && <p role="alert" className="notice error">{error || sessionError}</p>}
    <Outlet />
  </>;
}
