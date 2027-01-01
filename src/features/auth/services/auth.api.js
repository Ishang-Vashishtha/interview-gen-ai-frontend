import axios from "axios";

const API_BASE_URL =
  import.meta.env.VITE_API_URL || "https://interview-gen-ai-backend.onrender.com";

const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
});

function extractErrorMessage(error, fallback) {
  return error?.response?.data?.message || error?.message || fallback;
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
