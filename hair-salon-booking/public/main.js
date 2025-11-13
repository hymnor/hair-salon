async function fetchJSON(url, options = {}) {
  const res = await fetch(url, {
    headers: { "Content-Type": "application/json" },
    ...options
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || res.statusText);
  }
  return res.json();
}

async function loadServices() {
  const services = await fetchJSON("/api/services");
  const select = document.getElementById("serviceSelect");
  const tableBody = document.querySelector("#servicesTable tbody");

  select.innerHTML = "";
  tableBody.innerHTML = "";

  services.forEach(service => {
    const opt = document.createElement("option");
    opt.value = service.id;
    opt.textContent = `${service.name} – RM${service.price}`;
    select.appendChild(opt);

    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${service.name}</td>
      <td>${service.durationMinutes} min</td>
      <td>RM ${service.price}</td>
    `;
    tableBody.appendChild(tr);
  });
}

async function loadStaff() {
  const staff = await fetchJSON("/api/staff");
  const select = document.getElementById("staffSelect");

  select.innerHTML = "";
  staff.forEach(member => {
    const opt = document.createElement("option");
    opt.value = member.id;
    opt.textContent = `${member.name} (${member.shiftStart} – ${member.shiftEnd})`;
    select.appendChild(opt);
  });
}

async function handleBookingSubmit(e) {
  e.preventDefault();
  const messageEl = document.getElementById("bookingMessage");
  messageEl.textContent = "";

  const body = {
    customerName: document.getElementById("customerName").value.trim(),
    customerPhone: document.getElementById("customerPhone").value.trim(),
    customerEmail: document.getElementById("customerEmail").value.trim(),
    serviceId: document.getElementById("serviceSelect").value,
    staffId: document.getElementById("staffSelect").value,
    date: document.getElementById("date").value,
    time: document.getElementById("time").value,
    notes: document.getElementById("notes").value.trim()
  };

  try {
    await fetchJSON("/api/appointments", {
      method: "POST",
      body: JSON.stringify(body)
    });
    messageEl.textContent = "Your booking was created successfully!";
    messageEl.classList.remove("error");
    messageEl.classList.add("success");
    e.target.reset();
  } catch (err) {
    console.error(err);
    messageEl.textContent = "Failed to create booking. Please check your details.";
    messageEl.classList.remove("success");
    messageEl.classList.add("error");
  }
}

document.addEventListener("DOMContentLoaded", async () => {
  try {
    await Promise.all([loadServices(), loadStaff()]);
  } catch (err) {
    console.error(err);
  }
  const form = document.getElementById("bookingForm");
  form.addEventListener("submit", handleBookingSubmit);
});
