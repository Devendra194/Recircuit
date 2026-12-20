# ReCircuit

Student-to-student hardware resale. Don't scrap it. Recircuit it.

## Setup

Requires Node.js 20.19+ or 22.12+, npm, and an accessible MongoDB instance.

1. Copy `client/.env.example` to `client/.env` and `server/.env.example` to `server/.env`.
2. Set `MONGODB_URI` to your MongoDB connection string. Set `JWT_SECRET` to a unique, cryptographically random secret of at least 32 bytes (for example, generate one with `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`). Never use the example value in deployment.
3. Set `CLIENT_URL` to the exact frontend origin, without a trailing slash. It must be HTTPS in production. Configure `VITE_API_URL` to the backend origin. Production requires HTTPS and a same-site frontend and API for the `SameSite=Lax` secure cookie.
4. Run `npm install` in both `client` and `server`, then run `npm run dev` in each directory. The API waits for MongoDB before listening.
5. Open the URL printed by Vite. `GET http://localhost:5000/api/health` reports server and database status.

Authentication uses an HTTP-only cookie. State-changing API requests require the configured `Origin` and `X-Requested-With: ReCircuit` header. Login and registration are rate-limited in memory, per server instance. Logout clears the browser cookie; an already copied JWT remains valid until its seven-day expiry. Use a shared rate-limit store and session revocation if deploying across instances or requiring immediate token invalidation.

## Hardware listings

Authenticated students can create and edit listings at `/sell` and `/my-listings`. Product APIs are `POST /api/products`, `GET /api/products/mine`, `GET /api/products/:id`, `PUT /api/products/:id`, and `DELETE /api/products/:id`. Create and update accept multipart form data; updates include a JSON `retainedImages` array of existing image paths. The server derives the seller, college, city, status, and savings rather than trusting submitted values. Selling price must be positive and no greater than the original price; prices accept up to two decimal places.

Images are optional. Up to five JPEG, PNG, or WebP files of at most 5 MB each are decoded, checked, and re-encoded as WebP. When Cloudinary is configured, new uploads go to Cloudinary; without credentials, development uses `server/uploads/`. Production requires Cloudinary credentials. Older local image paths remain supported, but local files require persistent storage and backups; migrate any legacy local files before deploying to an ephemeral server. Image upload handling uses memory, so deployments should also enforce request concurrency and resource limits.

To independently verify access and upload validation, create two student accounts, create a listing with a valid image as the first, and attempt its update and deletion as the second (both should return 403). Try creating a listing without a session (401), with a selling price above the original (400), with six images or a file over 5 MB (400), and with a text file declared as `image/png` (400). Edit and delete the listing as its owner, then verify its uploaded image URL returns 404. Send the configured `Origin` and `X-Requested-With: ReCircuit` headers with state-changing API requests.

## Marketplace

`GET /api/products` returns available listings with pagination and supports `search`, `category`, `condition`, `college`, `city`, `minPrice`, `maxPrice`, `sort`, `page`, and `limit`. Sort values are `newest`, `price_asc`, `price_desc`, and `savings`. The marketplace keeps these filters in the URL. Search matches literal text in the name, brand/model, and description; the substring search may scan matching products as the catalog grows. Product detail pages show public seller information and related available listings. Authenticated students can send offers and fixed-price purchase requests.


## Offers and reservations

Offers require MongoDB transactions, so MongoDB must run as a replica set (MongoDB Atlas supports transactions). A standalone local MongoDB server cannot process offer actions. Buyers can send one active offer per product, withdraw it, or respond to a seller counteroffer; sellers can accept or reject pending offers and counter negotiable listings. Accepting an offer atomically reserves the product and stores the agreed price. Other outstanding offers remain visible but cannot be accepted after the product is reserved. Reservations do not expire automatically; reserved and sold listings cannot be edited or deleted. No payment, delivery, or messaging system is included.


## Transactions and dashboard

Accepting an offer atomically creates an active transaction and reserves the product. Either participant can propose a campus location and future pickup time; both must agree before independently confirming the exchange. The product becomes sold only when both confirm. Either participant can request cancellation, which takes effect only when the other agrees; the reserved listing is then made available again. A participant can revoke their own pending cancellation request. These operations require MongoDB transactions and therefore a replica set or Atlas.

The dashboard totals completed transactions only. Money saved is the original product price at acceptance less the final agreed price, floored at zero; money recovered is the final agreed price. History shows the latest 50 completed purchases and sales, while totals include all completed transactions.


## Demo seed

From `server`, run `npm run seed` using your existing MongoDB and DNS settings. The script inserts five fictional student accounts and 20 clearly labeled demo listings. Demo accounts have randomly generated unknown passwords and cannot be used to log in. Listings are fictional and their photos are representative, not photos of items for sale. The first run requires internet access to download the images. Existing demo records are left unchanged on later runs; the script stops on conflicting IDs or email addresses rather than overwriting them. New demo images follow the configured storage backend. Existing local demo images remain in `server/uploads/` until migrated; that folder is ignored by Git and should be backed up with the database.

### Image attribution

Images are sourced from Wikimedia Commons. They are resized where necessary and re-encoded as WebP; the following links identify each original, author, and license. Some photographs show the component within a project or alongside other components.

| Demo listing | Original image and author | License |
| --- | --- | --- |
| Arduino UNO R3 | [Arduino Uno - R3.jpg](https://commons.wikimedia.org/wiki/File:Arduino_Uno_-_R3.jpg) — SparkFun Electronics from Boulder, USA | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0) |
| Arduino Nano | [Arduino Nano V3.0.JPG](https://commons.wikimedia.org/wiki/File:Arduino_Nano_V3.0.JPG) — Mauricio V. Genta | [CC0](http://creativecommons.org/publicdomain/zero/1.0/deed.en) |
| Arduino Mega 2560 | [Arduino MEGA 2560 R3, front side.jpg](https://commons.wikimedia.org/wiki/File:Arduino_MEGA_2560_R3,_front_side.jpg) — Dsimic | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) |
| Raspberry Pi 4 | [Raspberry Pi 4 B.png](https://commons.wikimedia.org/wiki/File:Raspberry_Pi_4_B.png) — Batocera Team | [CC0](http://creativecommons.org/publicdomain/zero/1.0/deed.en) |
| ESP32 Development Board | [ESP32 Dev Board.jpg](https://commons.wikimedia.org/wiki/File:ESP32_Dev_Board.jpg) — Edwiyanto | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) |
| ESP8266 NodeMCU | [NodeMCU DEVKIT 1.0.jpg](https://commons.wikimedia.org/wiki/File:NodeMCU_DEVKIT_1.0.jpg) — Vowstar | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) |
| Ultrasonic Sensor HC-SR04 | [SparkFun HC-SR04 Ultrasonic-Sensor 13959-01a.jpg](https://commons.wikimedia.org/wiki/File:SparkFun_HC-SR04_Ultrasonic-Sensor_13959-01a.jpg) — SparkFun | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0) |
| DHT11 Temperature Sensor | [Dht11.jpg](https://commons.wikimedia.org/wiki/File:Dht11.jpg) — Edwiyanto | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) |
| IR Sensor Module | [PIR-inexpensive.jpg](https://commons.wikimedia.org/wiki/File:PIR-inexpensive.jpg) — Lethalattraction | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) |
| Soil Moisture Sensor | [Soil moisture sensor.JPG](https://commons.wikimedia.org/wiki/File:Soil_moisture_sensor.JPG) — Sealman | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) |
| Servo Motor SG90 | [Tower Pro SG90 micro servo motor.jpg](https://commons.wikimedia.org/wiki/File:Tower_Pro_SG90_micro_servo_motor.jpg) — Suyash Dwivedi | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) |
| L298N Motor Driver | [Módulo Driver de Motor Ponte H L298N (Vista Superior).png](https://commons.wikimedia.org/wiki/File:M%C3%B3dulo_Driver_de_Motor_Ponte_H_L298N_(Vista_Superior).png) — Luiz Augusto Souza de Mesquita | [CC0](http://creativecommons.org/publicdomain/zero/1.0/deed.en) |
| Robotics Car Kit | [Line follower.jpg](https://commons.wikimedia.org/wiki/File:Line_follower.jpg) — Marcmccomb | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) |
| Breadboard and Jumper Wires | [Breadboard connection.JPG](https://commons.wikimedia.org/wiki/File:Breadboard_connection.JPG) — Mbroemme5783 | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) |
| LCD 16x2 Display | [16x2 Character LCD Display.jpg](https://commons.wikimedia.org/wiki/File:16x2_Character_LCD_Display.jpg) — oomlout | [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0) |
| OLED Display Module | [MicroSD card connected to Arduino nano with OLED display.jpg](https://commons.wikimedia.org/wiki/File:MicroSD_card_connected_to_Arduino_nano_with_OLED_display.jpg) — Turbospok | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) |
| Digital Multimeter | [Digital Multimeter.jpg](https://commons.wikimedia.org/wiki/File:Digital_Multimeter.jpg) — oomlout | [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0) |
| Soldering Iron Kit | [Soldering iron and accessories.jpg](https://commons.wikimedia.org/wiki/File:Soldering_iron_and_accessories.jpg) — oomlout | [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0) |
| RFID RC522 Module | [RFID-RC522 photo.jpg](https://commons.wikimedia.org/wiki/File:RFID-RC522_photo.jpg) — Giacomo Alessandroni | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) |
| Arduino Starter Kit | [Kit Arduino 2016.jpg](https://commons.wikimedia.org/wiki/File:Kit_Arduino_2016.jpg) — BDaniel | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) |


## Cloudinary setup and demo migration

Set `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET` in `server/.env` or the deployment environment. Keep the API secret server-side; do not place it in Vite variables or commit it. All three settings must be present together. Restart the backend after changing them. Production will refuse to start without them.

After configuring Cloudinary, run `npm run migrate:demo-images` from `server`. The migration targets only the 20 deterministic demo listings, verifies their local images, uploads with content-derived IDs and `overwrite: false`, checks CDN delivery, and updates references only if the listing has not changed concurrently. It is safe to rerun and retains the original local files. Migrated demo images can be shared, so they are not deleted automatically from Cloudinary when a listing is removed. The migration does not move other users’ local uploads; retain persistent storage for those files until they have been migrated separately.

## Render deployment

The included `render.yaml` deploys the Vite frontend and Express API together as one web service. Render supplies `RENDER_EXTERNAL_URL`, which the server uses as the trusted origin unless `CLIENT_URL` is explicitly set. This keeps the frontend and API on the same origin for secure session cookies. For a custom domain, set `CLIENT_URL` to its exact HTTPS origin and access the application through that domain.

Create a Render Blueprint from the repository and provide `MONGODB_URI`, `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET` in Render's environment settings. Render generates a fresh `JWT_SECRET`; keep these values out of Git. Configure MongoDB Atlas network access for Render's outbound addresses. Existing images still referenced by local `/uploads/` paths require a persistent disk or separate migration; the demo images migrated to Cloudinary do not. Render's free service can spin down during inactivity. Verify `/api/health`, sign-in, and a product image after deployment.
