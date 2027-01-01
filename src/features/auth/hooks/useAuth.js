import { useCallback, useContext } from "react";
import { AuthContext } from "../auth.context";
import { login, register, logout, getMe } from "../services/auth.api";

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }

  const { user, setUser, loading, setLoading, error, setError } = context;

  const handleLogin = useCallback(
    async ({ email, password }) => {
      setLoading(true);
      setError(null);
      try {
        const data = await login({ email, password });
        setUser(data.user);
        return { success: true, user: data.user };
      } catch (err) {
        const message = err.message || "Failed to login.";
        setError(message);
        return { success: false, error: message };
      } finally {
        setLoading(false);
      }
    },
    [setError, setLoading, setUser],
  );

  const handleRegister = useCallback(
    async ({ username, email, password }) => {
      setLoading(true);
      setError(null);
      try {
        const data = await register({ username, email, password });
        setUser(data.user);
        return { success: true, user: data.user };
      } catch (err) {
        const message = err.message || "Failed to register.";
        setError(message);
        return { success: false, error: message };
      } finally {
        setLoading(false);
      }
    },
    [setError, setLoading, setUser],
  );

  const handleLogout = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      await logout();
      setUser(null);
      return { success: true };
    } catch (err) {
      const message = err.message || "Failed to logout.";
      setError(message);
      setUser(null);
      return { success: false, error: message };
    } finally {
      setLoading(false);
    }
  }, [setError, setLoading, setUser]);

  const handleGetMe = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getMe();
      setUser(data.user);
      return data.user;
    } catch {
      setUser(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, [setLoading, setUser]);

  return {
    user,
    loading,
    error,
    setError,
    handleLogin,
    handleRegister,
    handleLogout,
    handleGetMe,
  };
};
