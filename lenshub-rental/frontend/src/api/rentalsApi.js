async function parseResponse(res) {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export async function fetchHealth() {
  return parseResponse(await fetch("/api/health"));
}

export async function fetchDevices() {
  return parseResponse(await fetch("/api/devices"));
}

export async function fetchRentals({ status = "", category = "", date = "" } = {}) {
  const params = new URLSearchParams();
  if (status) params.set("status", status);
  if (category) params.set("category", category);
  if (date) params.set("date", date);
  const query = params.toString();
  return parseResponse(await fetch(`/api/rentals${query ? `?${query}` : ""}`));
}

function postJson(url, payload) {
  return fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload ?? {}),
  });
}

export async function pickUpRental(id) {
  return parseResponse(await postJson(`/api/rentals/${id}/pickup`));
}

export async function extendRental(id, newEndDate) {
  return parseResponse(await postJson(`/api/rentals/${id}/extend`, { newEndDate }));
}

export async function fetchExtensionHistory(id) {
  return parseResponse(await fetch(`/api/rentals/${id}/extensions`));
}

export async function returnRental(id, damageFee) {
  return parseResponse(await postJson(`/api/rentals/${id}/return`, damageFee === undefined ? {} : { damageFee }));
}

export async function fetchReturnReport(from, to) {
  const params = new URLSearchParams();
  if (from) params.set("from", from);
  if (to) params.set("to", to);
  return parseResponse(await fetch(`/api/reports/returns?${params.toString()}`));
}

export async function createRental(payload) {
  return parseResponse(
    await fetch("/api/rentals", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    })
  );
}
