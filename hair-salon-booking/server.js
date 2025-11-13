const express = require("express");
const path = require("path");
const { Resend } = require("resend");

const app = express();
const PORT = process.env.PORT || 3000;

// ----- Resend Setup -----
const resendApiKey = process.env.RESEND_API_KEY;
const resend =
  resendApiKey && new Resend(resendApiKey);

// email addresses from env (configure these on Render)
const SALON_EMAIL_TO = process.env.SALON_EMAIL_TO || "owner@example.com";
const SALON_EMAIL_FROM =
  process.env.SALON_EMAIL_FROM || "Salon <no-reply@example.com>";

// ----- Middleware -----
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

// ----- In-memory "database" -----

let services = [
  { id: 1, name: "Haircut", durationMinutes: 45, price: 60 },
  { id: 2, name: "Hair Color", durationMinutes: 120, price: 180 },
  { id: 3, name: "Wash & Blow-dry", durationMinutes: 30, price: 40 }
];

let staff = [
  { id: 1, name: "Sara", role: "Stylist", shiftStart: "10:00", shiftEnd: "18:00" },
  { id: 2, name: "Lina", role: "Senior Stylist", shiftStart: "11:00", shiftEnd: "19:00" }
];

let appointments = [];
let nextAppointmentId = 1;
let nextServiceId = 4;
let nextStaffId = 3;

// ----- SERVICES (pricing) -----

app.get("/api/services", (req, res) => {
  res.json(services);
});

app.post("/api/services", (req, res) => {
  const { name, durationMinutes, price } = req.body;
  if (!name || !durationMinutes || !price) {
    return res
      .status(400)
      .json({ error: "Name, durationMinutes and price are required." });
  }
  const newService = {
    id: nextServiceId++,
    name,
    durationMinutes: Number(durationMinutes),
    price: Number(price)
  };
  services.push(newService);
  res.status(201).json(newService);
});

app.put("/api/services/:id", (req, res) => {
  const id = Number(req.params.id);
  const service = services.find(s => s.id === id);
  if (!service) return res.status(404).json({ error: "Service not found" });

  const { name, durationMinutes, price } = req.body;
  if (name !== undefined) service.name = name;
  if (durationMinutes !== undefined)
    service.durationMinutes = Number(durationMinutes);
  if (price !== undefined) service.price = Number(price);

  res.json(service);
});

app.delete("/api/services/:id", (req, res) => {
  const id = Number(req.params.id);
  const index = services.findIndex(s => s.id === id);
  if (index === -1) return res.status(404).json({ error: "Service not found" });
  const deleted = services.splice(index, 1)[0];
  res.json(deleted);
});

// ----- STAFF + SHIFTS -----

app.get("/api/staff", (req, res) => {
  res.json(staff);
});

app.post("/api/staff", (req, res) => {
  const { name, role, shiftStart, shiftEnd } = req.body;
  if (!name || !role) {
    return res.status(400).json({ error: "Name and role are required." });
  }
  const newStaff = {
    id: nextStaffId++,
    name,
    role,
    shiftStart: shiftStart || "10:00",
    shiftEnd: shiftEnd || "18:00"
  };
  staff.push(newStaff);
  res.status(201).json(newStaff);
});

app.put("/api/staff/:id/shift", (req, res) => {
  const id = Number(req.params.id);
  const member = staff.find(s => s.id === id);
  if (!member) return res.status(404).json({ error: "Staff member not found" });

  const { shiftStart, shiftEnd } = req.body;
  if (shiftStart) member.shiftStart = shiftStart;
  if (shiftEnd) member.shiftEnd = shiftEnd;

  res.json(member);
});

// ----- APPOINTMENTS -----

app.get("/api/appointments", (req, res) => {
  const detailed = appointments.map(a => {
    const service = services.find(s => s.id === a.serviceId);
    const staffMember = staff.find(s => s.id === a.staffId);
    return {
      ...a,
      serviceName: service ? service.name : null,
      staffName: staffMember ? staffMember.name : null
    };
  });
  res.json(detailed);
});

app.post("/api/appointments", async (req, res) => {
  const {
    customerName,
    customerPhone,
    customerEmail,
    serviceId,
    staffId,
    date,
    time,
    notes
  } = req.body;

  if (!customerName || !serviceId || !staffId || !date || !time) {
    return res
      .status(400)
      .json({ error: "Missing required booking fields." });
  }

  const newAppointment = {
    id: nextAppointmentId++,
    customerName,
    customerPhone: customerPhone || "",
    customerEmail: customerEmail || "",
    serviceId: Number(serviceId),
    staffId: Number(staffId),
    date, // YYYY-MM-DD
    time, // HH:mm
    notes: notes || "",
    status: "booked"
  };

  appointments.push(newAppointment);

  // Try to send email – don't block booking if email fails
  if (resend) {
    try {
      const service = services.find(s => s.id === newAppointment.serviceId);
      const staffMember = staff.find(s => s.id === newAppointment.staffId);

      const subject = `New Booking #${newAppointment.id} – ${newAppointment.customerName}`;
      const html = `
        <h2>New Hair Salon Booking</h2>
        <p><strong>Client:</strong> ${newAppointment.customerName}</p>
        <p><strong>Phone:</strong> ${newAppointment.customerPhone || "N/A"}</p>
        <p><strong>Email:</strong> ${newAppointment.customerEmail || "N/A"}</p>
        <p><strong>Service:</strong> ${service ? service.name : newAppointment.serviceId}</p>
        <p><strong>Staff:</strong> ${staffMember ? staffMember.name : newAppointment.staffId}</p>
        <p><strong>Date:</strong> ${newAppointment.date}</p>
        <p><strong>Time:</strong> ${newAppointment.time}</p>
        <p><strong>Notes:</strong> ${newAppointment.notes || "None"}</p>
        <p><strong>Status:</strong> ${newAppointment.status}</p>
      `;

      await resend.emails.send({
        from: SALON_EMAIL_FROM,
        to: [SALON_EMAIL_TO],
        subject,
        html
      });
    } catch (err) {
      console.error("Failed to send booking email:", err);
      // Don't throw; booking is still valid
    }
  } else {
    console.warn("RESEND_API_KEY not set – skipping email send.");
  }

  res.status(201).json(newAppointment);
});

app.put("/api/appointments/:id", (req, res) => {
  const id = Number(req.params.id);
  const appt = appointments.find(a => a.id === id);
  if (!appt) return res.status(404).json({ error: "Appointment not found" });

  const {
    customerName,
    customerPhone,
    customerEmail,
    serviceId,
    staffId,
    date,
    time,
    notes,
    status
  } = req.body;

  if (customerName !== undefined) appt.customerName = customerName;
  if (customerPhone !== undefined) appt.customerPhone = customerPhone;
  if (customerEmail !== undefined) appt.customerEmail = customerEmail;
  if (serviceId !== undefined) appt.serviceId = Number(serviceId);
  if (staffId !== undefined) appt.staffId = Number(staffId);
  if (date !== undefined) appt.date = date;
  if (time !== undefined) appt.time = time;
  if (notes !== undefined) appt.notes = notes;
  if (status !== undefined) appt.status = status;

  res.json(appt);
});

app.delete("/api/appointments/:id", (req, res) => {
  const id = Number(req.params.id);
  const index = appointments.findIndex(a => a.id === id);
  if (index === -1)
    return res.status(404).json({ error: "Appointment not found" });
  const deleted = appointments.splice(index, 1)[0];
  res.json(deleted);
});

// ----- Server start -----

app.listen(PORT, () => {
  console.log(`Hair salon booking system running on http://localhost:${PORT}`);
});
