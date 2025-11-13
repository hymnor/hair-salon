# Hair Salon Booking System

Node + Express booking system for a hair salon with:

- Customer booking page (`/public/index.html`)
- Admin dashboard (`/public/admin.html`)
- In-memory appointments, staff, and services
- Email notifications via Resend

## Local Setup

```bash
npm install
npm start
```

Then open:

- http://localhost:3000/index.html
- http://localhost:3000/admin.html

To enable email notifications, set these env variables:

- RESEND_API_KEY
- SALON_EMAIL_TO
- SALON_EMAIL_FROM
