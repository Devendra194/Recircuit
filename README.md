[README.md](https://github.com/user-attachments/files/36605886/README.md)
# ReCircuit

**Don't scrap it. ReCircuit it.**

A student-to-student marketplace for reusable electronic components and engineering project hardware, built with the MERN stack.

`MongoDB` · `Express.js` · `React` · `Node.js`

Developed by **Devendra Chaudhari** for the Frigga Cloud Labs Software Developer Internship assessment.

## 1. Problem statement

Engineering students frequently purchase electronic components for academic projects and leave them unused after completion. Other students may need the same hardware but face unnecessary expenses buying new components. ReCircuit connects these students through a campus-oriented marketplace, making hardware reuse more accessible and encouraging reduced electronic waste.

## 2. Features

- Student registration, login and authenticated sessions.
- Create and manage hardware listings with product photographs, condition, specifications and pricing.
- Browse, search, sort and filter the marketplace.
- View detailed product information, public seller profiles and related products.
- Submit fixed-price purchase requests or negotiate through offers and counteroffers.
- Reserve hardware atomically when an offer is accepted, preventing competing acceptances.
- Coordinate campus pickup and independently confirm the physical exchange.
- Mutually cancel incomplete transactions and release reservations.
- View purchase and sales history, listing statistics, active offers, recent activity, money saved and money recovered.
- Seed a demonstration catalogue for evaluation.

## 3. Technology stack

| Layer | Technology |
| --- | --- |
| Frontend | React, Vite, Tailwind CSS |
| Backend | Node.js, Express.js |
| Database | MongoDB Atlas, Mongoose |
| Authentication | JWT, HTTP-only cookies, bcrypt |
| Image handling | Multer, server-side image validation |
| Version control | Git, GitHub |

Cloudinary is the intended production image storage provider. Verify that the integration and migration are complete before treating it as deployed. Vercel and Render are proposed frontend and backend hosting platforms respectively.

## 4. System architecture

```mermaid
flowchart LR
    U[Student browser] --> R[React frontend]
    R -->|REST API / session cookie| E[Express backend]
    E --> M[Authentication and validation]
    M --> L[Business logic]
    L --> D[(MongoDB Atlas via Mongoose)]
    L --> I[Image storage]
    I -->|Product images| R
```

The React frontend communicates with Express through REST APIs. The backend validates requests, enforces permissions and manages business rules. Mongoose provides database access, while MongoDB transactions protect operations that must update multiple records consistently. Image storage is handled separately from product metadata.

## 5. Marketplace workflow

```mermaid
flowchart TD
    A[Register or log in] --> B{Buy or sell}
    B -->|Sell| C[Create hardware listing]
    C --> D[Marketplace]
    B -->|Buy| D
    D --> E[View product and submit request or offer]
    E --> F{Seller decision}
    F -->|Reject| G[Offer closed]
    F -->|Counter| H{Buyer decision}
    H -->|Reject| G
    H -->|Accept| I[Atomically reserve product and create transaction]
    F -->|Accept| I
    I --> J[Agree on campus pickup]
    J --> K{Exchange outcome}
    K -->|Both confirm| L[Complete transaction and mark sold]
    K -->|Mutual cancellation| M[Release reservation]
    M --> D
    L --> N[Update dashboard and history]
```

ReCircuit supports both fixed-price requests and negotiation. Payment and physical exchange take place outside the platform; the application coordinates and records the transaction rather than processing payment.

## 6. Database design

| Model | Responsibility |
| --- | --- |
| User | Student identity, credentials and public profile |
| Product | Seller reference, hardware details, images, prices and availability |
| Offer | Product, buyer and seller references, negotiation and offer status |
| Transaction | Accepted offer, participants, agreed price, pickup and exchange confirmations |

A user can create multiple listings and submit multiple offers. A product can receive multiple offers, but only one competing acceptance can reserve it at a time. An accepted offer creates its associated transaction atomically. Product availability transitions from Available to Reserved, then to Sold after both participants confirm; mutual cancellation restores availability.

## 7. Project structure

```text
ReCircuit/
├── client/          # React frontend
├── server/          # Express backend and database integration
│   └── src/
│       ├── config/  # Database and environment configuration
│       ├── models/  # Mongoose models
│       ├── app.js   # Express application
│       └── index.js # Backend startup
├── .gitignore
└── README.md
```

This is a simplified structure showing the known project components.

## 8. Installation and setup

### Prerequisites

- Node.js and npm
- Git
- MongoDB Atlas or another MongoDB replica set (required for transactional workflows)

Clone this repository using its GitHub clone URL, then open the project root in a terminal.

### Backend

```bash
cd server
npm install
```

Create `server/.env` using the project's environment example, if present. The following illustrates the core configuration; use the exact variable names required by the current codebase.

```dotenv
PORT=5000
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>/<database>
JWT_SECRET=<strong-random-secret>
# Optional DNS override if required by your network:
DNS_SERVERS=8.8.8.8,8.8.4.4
# Required only when Cloudinary storage is enabled:
CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=
```

Configure Atlas network access for the machine or hosting service running the backend. Never commit real credentials or `.env` files.

```bash
npm run dev
```

### Frontend

Open a separate terminal from the project root:

```bash
cd client
npm install
npm run dev
```

Open the URL printed by Vite (normally `http://localhost:5173`). The backend normally listens on port `5000`. For deployment, configure the frontend API URL, allowed origins and cookie settings according to the actual environment configuration.

### Demo data

The demonstration catalogue contains sample hardware listings. If the seed command is present in `server/package.json`, run the following from the server directory against a database intended for demonstration:

```bash
npm run seed
```

Use fictional accounts and clearly identified demo listings. Include only images that may legally be redistributed, with attribution where required. Ensure demo images are accessible from the deployed backend or persistent image storage.

### Production frontend build

```bash
cd client
npm run build
```

## 9. Security and data integrity

- Password hashing and HTTP-only JWT authentication cookies.
- Protected routes, resource ownership checks and participant-level authorization.
- Input validation, rate limiting and origin/custom-header CSRF checks.
- Public seller responses exclude private credentials and email addresses.
- Uploaded images are validated and re-encoded on the server.
- Offer acceptance uses a MongoDB transaction and unique index to prevent multiple competing acceptances.
- Reservation and transaction creation occur atomically.
- Sold status requires independent confirmation from both buyer and seller.
- Dashboard financial totals are calculated from completed transactions using recorded prices.

## 10. Testing and verification

The following summarizes reported development verification, rather than claiming a new independent audit of the repository.

| Area | Reported result |
| --- | --- |
| Authentication and listing APIs | Passed isolated local MongoDB checks |
| Marketplace and product details | Passed search, validation, privacy and ownership checks |
| Offers and negotiation | Passed submission, counteroffer, rejection, withdrawal and authorization checks |
| Concurrent acceptance | Exactly one of two competing acceptance attempts succeeded |
| Transaction lifecycle | Passed completion, cancellation, authorization and duplicate prevention checks |
| Dashboard | Passed completed-transaction calculations |
| Frontend production build | Passed at reported development stages |
| Atlas connectivity | Successful backend startup and user index initialization observed |

Offer and transaction tests used an isolated MongoDB replica set. A read-only check of the configured database found no accepted offers missing transaction records at the time of verification. Browser interactions, including gallery controls and the full end-to-end workflow, were not separately verified in the reported tests.

## 11. AI-assisted development — Code0 VS Code extension

The assessment specifies the [Code0 extension by Frigga Cloud Labs](https://marketplace.visualstudio.com/items?itemName=frigga.code0). Code0 was installed and attempted during development, particularly for MongoDB Atlas startup diagnostics. Its planning workflow produced a diagnostic plan, but authentication and plan-approval issues prevented further confirmed execution.

The following records the diagnostic work honestly, distinguishing Code0 involvement from independent checks and other AI assistance.

| Activity | Code0 involvement | Independent verification and outcome |
| --- | --- | --- |
| Atlas startup investigation | Diagnostic planning was attempted; an Atlas startup diagnostics plan was produced | Backend startup and database configuration were inspected; the connection failure was isolated for further troubleshooting |
| DNS resolution investigation | Related to the diagnostic effort; successful Code0 execution is not confirmed | Windows SRV lookup succeeded; Node's default SRV lookup failed; explicit Google DNS resolved SRV and TXT records |
| Backend connection verification | Further Code0 execution was blocked; no successful Code0 code change is claimed | Backend logs eventually confirmed MongoDB connection, user index initialization and Express listening on port 5000 |

Other AI-assisted development was performed using Codex. Its contributions are not attributed to Code0. Suggestions were checked through API tests, database operations and production builds as reported above.

**Assessment limitation:** The available record does not establish three to five successfully completed Code0-assisted activities. Authentication and workflow blockers limited its confirmed use. Additional activities should be documented only if supported by actual extension history and independently verified outcomes.

## 12. Engineering challenges and solutions

**MongoDB Atlas connectivity:** Node's default DNS resolution returned an SRV lookup error. Explicit DNS configuration enabled successful SRV and TXT lookups. Database startup was subsequently verified through successful connection and index initialization. The exact cause of the later server-selection failure was not conclusively established.

**Concurrent purchases:** Multiple buyers can submit offers for the same hardware. MongoDB transactions and a unique index protect the reservation process from competing acceptance requests.

**Transaction consistency:** Product reservation and transaction creation are atomic. Independent buyer and seller confirmations prevent premature completion, while mutual cancellation releases the reservation.

## 13. Screenshots and demonstration

The recommended demonstration covers the marketplace, product details, offer negotiation, campus exchange and student dashboard. Add actual screenshots or a recorded demonstration here before submission. Add a live deployment link only after verifying it works.

## 14. Known limitations and future improvements

- Reservations do not expire automatically.
- Online payments, shipping and real-time chat are outside the current MVP scope.
- Offer and transaction operations require a MongoDB replica set.
- Browser-based end-to-end verification remains incomplete in the reported testing.
- Local image storage requires persistent storage or completed cloud migration for production hosting.
- Optional future improvements include notifications, wishlist, automatic reservation expiry and moderation tools.

## 15. Developer

**Devendra Chaudhari**  
Computer Engineering Student  
Konkan Gyanpeeth College of Engineering, Karjat

Developed for the Frigga Cloud Labs Software Developer Internship assessment.
