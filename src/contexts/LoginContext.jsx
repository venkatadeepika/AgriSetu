import { createContext, useState, useEffect, useCallback } from "react";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { authentication } from "../firebase";
import api, { errorMessage } from "../api";

const LoginContext = createContext();

function LoginProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);
  const [demo, setDemo] = useState(false);
  const [error, setError] = useState("");
  const refreshUser = useCallback(async () => {
    const response = await api.get("/api/me");
    setUser(response.data.user);
    return response.data.user;
  }, []);

  useEffect(() => {
    let active = true;
    let unsubscribe;
    async function initialize() {
      try {
        const { data } = await api.get("/api/config");
        if (!active) return;
        setDemo(data.demo);
        if (data.demo) {
          if (sessionStorage.getItem("agrisetu-demo-token")) await refreshUser();
          setReady(true);
          return;
        }
        sessionStorage.removeItem("agrisetu-demo-token");
        unsubscribe = onAuthStateChanged(authentication, async (identity) => {
          try {
            if (identity) await refreshUser();
            else setUser(null);
          } catch (failure) {
            setError(errorMessage(failure));
          } finally {
            setReady(true);
          }
        });
      } catch (failure) {
        if (active) {
          sessionStorage.removeItem("agrisetu-demo-token");
          setError(errorMessage(failure));
          setReady(true);
        }
      }
    }
    initialize();
    return () => { active = false; if (unsubscribe) unsubscribe(); };
  }, [refreshUser]);

  async function loginDemo(role) {
    const { data } = await api.post("/api/demo/login", { role });
    sessionStorage.setItem("agrisetu-demo-token", data.token);
    await refreshUser();
    setError("");
  }
  async function logout() {
    sessionStorage.removeItem("agrisetu-demo-token");
    await signOut(authentication);
    setUser(null);
    setError("");
  }

  return (
    <LoginContext.Provider value={{
      user, ready, demo, error, refreshUser, loginDemo, logout,
      account: user?.phoneNumber || "", loginStatus: Boolean(user)
    }}>
      {children}
    </LoginContext.Provider>
  );
}

export { LoginContext, LoginProvider };
