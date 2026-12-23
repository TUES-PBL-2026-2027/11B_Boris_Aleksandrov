import { useState } from "react";
import Login from "./Login";
import Workspace from "./Workspace";

const STORAGE_KEY = "staff";

// Shows the login form or the workspace.
export default function Staff() {
  // The sign-in lives in this tab only: it survives a refresh and is gone when the tab closes.
  const [token, setToken] = useState(() => sessionStorage.getItem(STORAGE_KEY));

  function login(newToken: string) {
    sessionStorage.setItem(STORAGE_KEY, newToken);
    setToken(newToken);
  }
  function logout() {
    sessionStorage.removeItem(STORAGE_KEY);
    setToken(null);
  }
  return token ? <Workspace token={token} logout={logout} /> : <Login login={login} />;
}
