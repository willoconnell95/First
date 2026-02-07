# VC Deal Flow Management System

A full-stack deal pipeline tracker for venture capital firms. Manage deals from sourcing through close, track founders, upload pitch decks, add notes, and export reports.

## Requirements

- **Node.js** v18 or later

That's it. No C++ compiler, no Python, no Visual Studio Build Tools. The database engine (`sql.js`) runs as pure WebAssembly, so it works on any OS and architecture including **Windows ARM64**.

## Setup

```bash
# Install dependencies
npm install

# (Optional) Load sample data — 10 deals, 4 team members, 10 tags
npm run seed

# Start the server
npm start
```

Then open **http://localhost:3000** in your browser.

## Features

| Feature           | Description                                                       |
|-------------------|-------------------------------------------------------------------|
| Pipeline Board    | Kanban-style view with 8 stages (Sourced → Closed / Passed)      |
| Deal Management   | Create, edit, delete deals with full company details              |
| Founder Profiles  | Name, title, email, phone, LinkedIn, bio per deal                 |
| Pitch Deck Upload | Upload PDF, PPTX, PPT, Keynote, or image files (up to 50 MB)     |
| Notes             | Timestamped notes with author attribution                         |
| Team & Owners     | Add team members (partner/principal/associate/analyst) and assign  |
| Search & Filter   | Full-text search, filter by stage, sector, or owner               |
| Export            | Download CSV or JSON; view summary reports with charts            |

## Project Structure

```
├── public/             # Frontend (vanilla HTML/CSS/JS)
│   ├── index.html
│   ├── styles.css
│   └── app.js
├── server/
│   ├── index.js        # Express server entry point
│   ├── db.js           # sql.js database wrapper
│   ├── seed.js         # Sample data loader
│   └── routes/
│       ├── deals.js    # Deals CRUD, pipeline, stats
│       ├── founders.js # Founder management
│       ├── notes.js    # Notes per deal
│       ├── users.js    # Team members
│       ├── pitchdecks.js # File upload/download
│       └── export.js   # CSV, JSON, report export
├── data/               # SQLite database (auto-created, gitignored)
└── uploads/            # Uploaded pitch decks (gitignored)
```

## Windows ARM64 Notes

This app was specifically designed to run on Windows ARM64 without any native compilation:

- **sql.js** uses WebAssembly instead of native C++ bindings, so `npm install` works instantly without build tools
- All other dependencies (Express, multer, cors, uuid) are pure JavaScript
- Tested with Node.js for Windows ARM64
