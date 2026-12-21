const API_BASE = "http://localhost:3000"; // استبدله برابط HTTPS عند رفع الخادم

async function apiRequest(path, options = {}) {
  const token = sessionStorage.getItem("rafiqi_token");
  const headers = {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };
  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "REQUEST_FAILED");
  return data;
}

export const rafiqiApi = {
  requestOtp: (phone) =>
    apiRequest("/v1/auth/otp/request", {
      method: "POST",
      body: JSON.stringify({ phone }),
    }),

  verifyOtp: async (phone, code, fullName) => {
    const data = await apiRequest("/v1/auth/otp/verify", {
      method: "POST",
      body: JSON.stringify({ phone, code, fullName }),
    });
    sessionStorage.setItem("rafiqi_token", data.accessToken);
    return data;
  },

  getBalance: () => apiRequest("/v1/wallets/me"),
  getTransactions: () => apiRequest("/v1/transactions"),

  transfer: (recipientPhone, amountMinor, description) =>
    apiRequest("/v1/transfers", {
      method: "POST",
      headers: { "Idempotency-Key": crypto.randomUUID() },
      body: JSON.stringify({
        recipientPhone,
        amountMinor: String(amountMinor),
        description,
      }),
    }),
};
