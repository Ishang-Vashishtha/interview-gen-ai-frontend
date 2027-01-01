import axios from "axios";

const API_BASE_URL =
  import.meta.env.VITE_API_URL || "https://interview-gen-ai-backend.onrender.com";

const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
});

function extractErrorMessage(error, fallback) {
  const serverMessage = error?.response?.data?.message;
  if (serverMessage) return serverMessage;
  if (
    error?.message === "Network Error" ||
    error?.code === "ECONNABORTED" ||
    /failed to fetch/i.test(error?.message || "")
  ) {
    return "Unable to reach the server. Please check your connection and try again.";
  }
  return error?.message || fallback;
}

/**
 * Silent fire-and-forget ping to wake up Render cold-start instances.
 */
export async function wakeBackend() {
  try {
    await api.get("/health", { timeout: 10000 });
  } catch {
    // Intentionally silent
  }
}

export async function register({ username, email, password }) {
  try {
    const response = await api.post("/api/auth/register", {
      username,
      email,
      password,
    });
    return response.data;
  } catch (error) {
    throw new Error(extractErrorMessage(error, "Registration failed."), {
      cause: error,
    });
  }
}

export async function verifyOtp({ email, otp }) {
  try {
    const response = await api.post("/api/auth/verify-otp", {
      email,
      otp,
    });
    return response.data;
  } catch (error) {
    throw new Error(extractErrorMessage(error, "OTP verification failed."), {
      cause: error,
    });
  }
}

export async function resendOtp({ email }) {
  try {
    const response = await api.post("/api/auth/resend-otp", {
      email,
    });
    return response.data;
  } catch (error) {
    throw new Error(
      extractErrorMessage(error, "Failed to resend verification code."),
      { cause: error },
    );
  }
}

export async function login({ email, password }) {
  try {
    const response = await api.post("/api/auth/login", {
      email,
      password,
    });
    return response.data;
  } catch (error) {
    throw new Error(extractErrorMessage(error, "Login failed."), {
      cause: error,
    });
  }
}

export async function demoLogin() {
  try {
    const response = await api.post("/api/auth/demo-login");
    return response.data;
  } catch (error) {
    throw new Error(extractErrorMessage(error, "Failed to start Demo Mode."), {
      cause: error,
    });
  }
}

export async function logout() {
  try {
    const response = await api.get("/api/auth/logout");
    return response.data;
  } catch (error) {
    throw new Error(extractErrorMessage(error, "Logout failed."), {
      cause: error,
    });
  }
}

export async function getMe() {
  try {
    const response = await api.get("/api/auth/get-me");
    return response.data;
  } catch (error) {
    throw new Error(extractErrorMessage(error, "Not authenticated."), {
      cause: error,
    });
  }
}
