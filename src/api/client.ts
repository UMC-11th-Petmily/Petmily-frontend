import axios from "axios";

export const USE_MOCK =
  import.meta.env.DEV && import.meta.env.VITE_USE_MOCK !== "false";

export const apiClient = axios.create({
  baseURL: USE_MOCK ? "/" : import.meta.env.VITE_API_BASE_URL || "/",
});
