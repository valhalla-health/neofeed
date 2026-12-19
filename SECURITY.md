# Security policy

NeoFeed is a clinical tool used in a neonatal intensive care unit. It computes
parenteral nutrition orders that pharmacy compounds, and its backend holds
infant health data.

**Please do not open a public issue for a security problem.** Email
Valhalla.team.th@gmail.com with what you found and how to reproduce it. You
will get an acknowledgement, and a fix is treated as clinical-safety work.

Out of scope: the OAuth client ID and the Apps Script web-app URL in
`index.html` are public by design; access is enforced server-side in
`gas-backend.gs`.

Sessions (Pp, 2026-12-18): a sign-in lasts 3 days from issue on the device that
made it, with no idle logout, and the session token is kept in `localStorage` so
it survives a closed tab. One account has one active device: a later sign-in
signs the earlier one out (`reason: "SignedInElsewhere"`). A password change
signs every device out. These are `SESSION_MAX_AGE_MS` and the user epoch in
`gas-backend.gs`; they replace the 12 h cap and 30-minute idle logout of
2026-09-17. Pp confirmed this trade-off for shared ward PCs on 2026-12-19 (users
asked for it). The text filed for the KCMH IT security review may need updating;
it has not been checked. The TPN room page is exempt from one-device.
