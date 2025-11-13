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

async function loadAppointments() {
  const appointments = await fetchJSON("/api/appointments");
  const tbody = document.querySelector("#appointmentsTable tbody");
  tbody.innerHTML = "";

  appointments.forEach(a => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${a.id}</td>
      <td>${a.customerName}</td>
      <td>${a.serviceName || "-"}</td>
      <td>${a.staffName || "-"}</td>
      <td>${a.date}</td>
      <td>${a.time}</td>
      <td>${a.status}</td>
      <td>
        <button data-id="${a.id}" class="btn-small btn-delete">Delete</button>
      </td>
    `;
    tbody.appendChild(tr);
  });

  tbody.querySelectorAll(".btn-delete").forEach(btn => {
    btn.addEventListener("click", async () => {
      const id = btn.getAttribute("data-id");
      if (!confirm(`Delete appointment #${id}?`)) return;
      try {
        await fetchJSON(`/api/appointments/${id}`, { method: "DELETE" });
        await loadAppointments();
      } catch (err) {
        console.error(err);
        showAdminMessage("Failed to delete appointment.", true);
      }
    });
  });
}

async function loadStaff() {
  const staff = await fetchJSON("/api/staff");
  const tbody = document.querySelector("#staffTable tbody");
  const editStaffSelect = document.getElementById("editStaff");
  tbody.innerHTML = "";
  editStaffSelect.innerHTML = '<option value="">(no change)</option>';

  staff.forEach(member => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${member.id}</td>
      <td>${member.name}</td>
      <td>${member.role}</td>
      <td>${member.shiftStart} – ${member.shiftEnd}</td>
    `;
    tbody.appendChild(tr);

    const opt = document.createElement("option");
    opt.value = member.id;
    opt.textContent = member.name;
    editStaffSelect.appendChild(opt);
  });
}

async function loadServices() {
  const services = await fetchJSON("/api/services");
  const tbody = document.querySelector("#adminServicesTable tbody");
  tbody.innerHTML = "";

  services.forEach(s => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${s.id}</td>
      <td>${s.name}</td>
      <td>${s.durationMinutes} min</td>
      <td>RM ${s.price}</td>
    `;
    tbody.appendChild(tr);
  });
}

function showAdminMessage(text, isError = false) {
  const message = document.getElementById("adminMessage");
  message.textContent = text;
  message.classList.toggle("error", isError);
  message.classList.toggle("success", !isError);
}

// ----- Forms -----

async function handleEditAppointment(e) {
  e.preventDefault();
  const id = document.getElementById("editAppointmentId").value;
  const status = document.getElementById("editStatus").value;
  const date = document.getElementById("editDate").value;
  const time = document.getElementById("editTime").value;
  const staffId = document.getElementById("editStaff").value;

  const body = {};
  if (status) body.status = status;
  if (date) body.date = date;
  if (time) body.time = time;
  if (staffId) body.staffId = staffId;

  if (Object.keys(body).length === 0) {
    showAdminMessage("Nothing to update.", true);
    return;
  }

  try {
    await fetchJSON(`/api/appointments/${id}`, {
      method: "PUT",
      body: JSON.stringify(body)
    });
    showAdminMessage(`Appointment #${id} updated.`);
    e.target.reset();
    await loadAppointments();
  } catch (err) {
    console.error(err);
    showAdminMessage("Failed to update appointment.", true);
  }
}

async function handleShiftUpdate(e) {
  e.preventDefault();
  const id = document.getElementById("shiftStaffId").value;
  const shiftStart = document.getElementById("shiftStart").value;
  const shiftEnd = document.getElementById("shiftEnd").value;

  try {
    await fetchJSON(`/api/staff/${id}/shift`, {
      method: "PUT",
      body: JSON.stringify({ shiftStart, shiftEnd })
    });
    showAdminMessage(`Shift updated for staff #${id}.`);
    e.target.reset();
    await loadStaff();
  } catch (err) {
    console.error(err);
    showAdminMessage("Failed to update shift.", true);
  }
}

async function handleServiceForm(e) {
  e.preventDefault();
  const id = document.getElementById("serviceId").value;
  const name = document.getElementById("serviceName").value.trim();
  const durationMinutes = document.getElementById("serviceDuration").value;
  const price = document.getElementById("servicePrice").value;

  const body = { name, durationMinutes, price };

  try {
    if (id) {
      await fetchJSON(`/api/services/${id}`, {
        method: "PUT",
        body: JSON.stringify(body)
      });
      showAdminMessage(`Service #${id} updated.`);
    } else {
      await fetchJSON("/api/services", {
        method: "POST",
        body: JSON.stringify(body)
      });
      showAdminMessage("Service added.");
    }
    e.target.reset();
    await loadServices();
  } catch (err) {
    console.error(err);
    showAdminMessage("Failed to save service.", true);
  }
}

document.addEventListener("DOMContentLoaded", async () => {
  try {
    await Promise.all([loadAppointments(), loadStaff(), loadServices()]);
  } catch (err) {
    console.error(err);
  }

  document
    .getElementById("editAppointmentForm")
    .addEventListener("submit", handleEditAppointment);

  document
    .getElementById("shiftForm")
    .addEventListener("submit", handleShiftUpdate);

  document
    .getElementById("serviceForm")
    .addEventListener("submit", handleServiceForm);
});
