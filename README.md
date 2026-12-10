# LocalConnect

**LocalConnect** is a full-stack hyperlocal community platform built with React, Vite, Express, MongoDB, Socket.io, and WebRTC. It lets neighbors connect, share drops and polls, browse local thrift listings, chat with rich media, hop on live voice/video calls, and stay safe with built-in community moderation.

---

## Features

### Gen-Z / Alpha UI & Global Aura Themes
- **Global Aura System**: Switch your Aura theme from the Profile page (`ThemeContext`) and reflect the gradient/accent theme across the entire app.
- **Bento Profile & Vibes**: Custom Bento-grid profile layout (`Profile.jsx`) with selectable status vibes, copyable `@handle`, editable bio & avatar, saved drops/items tabs, and neighbor profiles (`UserProfile.jsx`).

### Hyperlocal & Global Community Feed
- **Block-First Feed**: Prioritizes drops by pincode, falls back to city/area, and then global drops (`Home.jsx`, `postController.js`), with a **Critical SOS** alert banner for urgent block posts.
- **Interactive Posts**: Create text/image posts, filter by category (`General`, `Help`, `Announcement`, `Event`, `Q&A`), search posts, vote on multi-option **Polls**, edit/delete posts, bookmark drops, inspect images in an in-app lightbox, and **Share to Chat** (`SharePostModal.jsx`).
- **Global Admin Broadcasts**: Posts and text updates created by `admin` accounts are visible to all users across every block and city (never hidden behind block-only filters).

### Discover People & Local Marketplace
- **Global & Block Directory**: Search anyone inside or outside your block by name, `@handle`, city, or pincode (`People.jsx`), filter by `Everyone`, `My Block`, or `Outside Block`, view profiles, or start a chat directly.
- **Block Marketplace**: List items with photos, pricing, category, and negotiability (`Marketplace.jsx`); mark items as `Available`, `Reserved`, or `Sold`; bookmark listings; inspect photos in an in-app detail modal; share listings into chat; and message sellers.

### Real-Time Chat, Media & WebRTC Calls
- **WhatsApp-Style Messages Workspace**: Full-height resizable split chat (`Messages.jsx`) with unread message dot indicator on the **Messages** navbar link, typing indicators, and message status ticks (single check when sent, double check when delivered/online, colored double check when read).
- **Rich Media & Chat Actions**: Send images (in-app lightbox), videos, audio files, recorded voice notes, emoji reactions, replies, live location cards, and shared posts/listings. Delete individual messages (`for me` / `for everyone`) or clear chat history from the 3-dot header menu.
- **Audio/Video Calls & Call Logs**: 1-on-1 WebRTC voice and video calling (`CallContext.jsx`, `CallModal.jsx`) with camera/mic toggles, screen sharing, Web Audio ringtones, `Calling` (offline) vs `Ringing` (online) status, and a dedicated **Call Logs** view.

### Live Alerts, Moderation Warnings & Admin Control Room
- **Admin Dashboard (`/admin`)**: Dedicated **Admin** link in the navbar with live pending report count badge (`Navbar.jsx`, `Admin.jsx`). Review or dismiss reported posts/listings, remove content, ban/unban users, and monitor warning counts.
- **People Ban Controls**: Admins can ban/unban non-admin users from the **Admin** dashboard (Reports & Users tabs), the **People** directory, or a user's **Profile** page.
- **Moderation Warnings & Alerts**: When an admin removes a user's reported post or marketplace listing, the author/seller automatically receives a persisted `'warning'` notification in **Alerts** (`Notifications.jsx`), an incremented `warningsCount`, a real-time Socket.io `'admin_warning'` event, and a dismissible top warning banner (`Layout.jsx`).
- **Report Protection Rules**: Report buttons are hidden on a user's own posts/listings, hidden for admin accounts, and hidden on posts/listings created by admins (enforced on both frontend UI and backend API).
- **Strict Ban Enforcement & 7-Day Auto-Cleanup**: Banned accounts are immediately disconnected from Socket.io (`account_banned`), logged out of the client (`api.js`, `AuthContext.jsx`), and blocked from logging in (`403`). One week (7 days) after being banned, `bannedCleanup.js` automatically deletes all of that user's posts, listings, messages, notifications, comments/likes/poll votes/reports, and account data.

---

## Tech Stack

### Frontend (`Local_Connect/frontend`)
- **React 19** + **Vite 8**
- **React Router DOM 7**
- **Axios** & **Socket.io-client 4**
- **Lucide React** (icons)
- **WebRTC** + Web Audio API + custom themed CSS (`src/index.css`)

### Backend (`Local_Connect/backend`)
- **Node.js** & **Express 5**
- **MongoDB** & **Mongoose 9**
- **Socket.io 4**
- **JWT (`jsonwebtoken`)** & **Bcrypt**
- **Multer** + **ImageKit** (automatically falls back to local disk serving at `/uploads` if ImageKit keys are not configured)
- **Helmet**, **CORS**, **Morgan**, **Dotenv**

---

## How to Run Locally

### 1. Clone the Repository
```bash
git clone https://github.com/Abhinaw-7/Local_Connect.git
cd Local_Connect
```

### 2. Setup the Backend
1. Navigate to the backend directory and install dependencies:
   ```bash
   cd backend
   npm install
   ```
2. Create `backend/.env`:
   ```env
   NODE_ENV=development
   PORT=5000
   MONGO_URI=your_mongodb_connection_string
   JWT_SECRET=your_super_secret_jwt_key
   FRONTEND_URL=http://localhost:5173

   # Optional: ImageKit credentials (leave unset to store uploads locally in backend/uploads/)
   # IMAGEKIT_PUBLIC_KEY=your_public_key
   # IMAGEKIT_PRIVATE_KEY=your_private_key
   # IMAGEKIT_URL_ENDPOINT=https://ik.imagekit.io/your_imagekit_id
   ```
3. Start the backend server:
   ```bash
   npm run dev
   ```
   *(Runs on `http://localhost:5000`)*

### 3. Setup the Frontend
1. Open a new terminal, navigate to the frontend directory, and install dependencies:
   ```bash
   cd frontend
   npm install
   ```
2. Create `frontend/.env`:
   ```env
   VITE_API_URL=http://localhost:5000/api
   VITE_SOCKET_URL=http://localhost:5000
   ```
3. Start the Vite dev server:
   ```bash
   npm run dev
   ```
   *(Runs on `http://localhost:5173`)*

---

## Admin Setup Scripts

From `Local_Connect/backend`:
- **Create or reset an admin user**:
  ```bash
  node utils/createAdmin.js <email> <username> <password>
  ```
- **Promote an existing user to admin**:
  ```bash
  npm run make-admin <email-or-username>
  ```

---

## Deployment Notes

### Database (MongoDB Atlas)
1. Create a cluster on MongoDB Atlas and configure Network Access (`0.0.0.0/0` or your host IPs).
2. Set `MONGO_URI` in your backend environment variables.

### Backend (Render / Railway)
1. Root directory: `backend`
2. Build command: `npm install`
3. Start command: `npm start` (`node server.js`)
4. Configure all `backend/.env` variables (`MONGO_URI`, `JWT_SECRET`, `FRONTEND_URL`, and optional ImageKit credentials).

### Frontend (Vercel)
1. Framework preset: `Vite`, Root directory: `frontend`
2. Set `VITE_API_URL` (e.g. `https://your-backend-url.onrender.com/api`) and `VITE_SOCKET_URL` (e.g. `https://your-backend-url.onrender.com`) in Vercel Environment Variables (`frontend/src/api.js` and `frontend/src/context/CallContext.jsx` read these automatically).
3. Deploy.
