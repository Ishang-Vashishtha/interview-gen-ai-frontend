import { useCallback, useContext } from "react";
import { AuthContext } from "../authContext";
import {
  login,
  demoLogin,
  register,
  verifyOtp,
  resendOtp,
  logout,
} from "../services/auth.api";

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }

  const { user, setUser, loading, setLoading, error, setError } = context;

  const handleLogin = useCallback(
    async ({ email, password }) => {
      setError(null);
      try {
        const data = await login({ email, password });
        setUser(data.user);
        return { success: true, user: data.user };
      } catch (err) {
        const message = err.message || "Failed to login.";
        setError(message);
        return { success: false, error: message };
      }
    },
    [setError, setUser],
  );

  const handleDemoLogin = useCallback(async () => {
    setError(null);
    try {
      const data = await demoLogin();
      setUser(data.user);
      return { success: true, user: data.user };
    } catch (err) {
      const message = err.message || "Failed to start Demo Mode.";
      setError(message);
      return { success: false, error: message };
    }
  }, [setError, setUser]);

  const handleRegister = useCallback(
    async ({ username, email, password }) => {
      setError(null);
      try {
        const data = await register({ username, email, password });
        if (data?.user) {
          setUser(data.user);
        }
        return {
          success: true,
          requiresVerification: Boolean(data?.requiresVerification),
          email: data?.email || email,
          cooldownSeconds: data?.cooldownSeconds || 60,
          message: data?.message,
          user: data?.user || null,
        };
      } catch (err) {
        const message = err.message || "Failed to register.";
        setError(message);
        return { success: false, error: message };
      }
    },
    [setError, setUser],
  );

  const handleVerifyOtp = useCallback(
    async ({ email, otp }) => {
      setError(null);
      try {
        const data = await verifyOtp({ email, otp });
        setUser(data.user);
        return { success: true, user: data.user };
      } catch (err) {
        const message = err.message || "Failed to verify OTP.";
        setError(message);
        return { success: false, error: message };
      }
    },
    [setError, setUser],
  );

  const handleResendOtp = useCallback(
    async ({ email }) => {
      setError(null);
      try {
        const data = await resendOtp({ email });
        return {
          success: true,
          cooldownSeconds: data?.cooldownSeconds || 60,
          message: data?.message,
        };
      } catch (err) {
        const message = err.message || "Failed to resend verification code.";
        setError(message);
        return { success: false, error: message };
      }
    },
    [setError],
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

  return {
    user,
    loading,
    error,
    setError,
    handleLogin,
    handleDemoLogin,
    handleRegister,
    handleVerifyOtp,
    handleResendOtp,
    handleLogout,
  };
};
