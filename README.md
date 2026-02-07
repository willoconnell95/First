# Tax Document Manager

Automatically categorise tax documents by emailing them to a confidential inbox. Documents are classified into Australian individual tax return categories using text extraction and keyword-based classification.

## Features

- **Email Ingestion** - Send documents to a dedicated email address; they are automatically downloaded, text-extracted, and classified
- **Australian Tax Categories** - Income (salary, dividends, interest, distributions), Deductions (car, home office, self-education, donations), Capital Gains, Private Health Insurance, Superannuation, Medicare, and more
- **Text Extraction** - Extracts text from PDF, DOCX, and images (OCR via Tesseract.js)
- **Auto-Classification** - Rules-based keyword scoring classifies documents with confidence scores
- **Manual Upload** - Upload documents directly via the web UI
- **Reclassify** - Move documents between categories if the auto-classification was wrong
- **File Preview** - View PDFs and images inline, download any file
- **Ingestion Log** - Full audit trail of email processing events

## Requirements

- **Node.js v18+** (works on Windows, macOS, Linux including ARM64)
- No native compilation needed (uses sql.js WebAssembly for SQLite)

## Setup

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment

```bash
cp .env.example .env
```

Edit `.env` with your email settings:

- **Gmail**: Use `imap.gmail.com` as host. You need a [Google App Password](https://myaccount.google.com/apppasswords) (not your regular password).
- **Outlook**: Use `imap-mail.outlook.com` as host.
- **Other IMAP**: Enter your IMAP server details.

Leave the IMAP fields blank to run without email (manual upload only).

### 3. Seed the database

```bash
npm run seed
```

This creates the tax return category structure.

### 4. Start the server

```bash
npm start
```

Open **http://localhost:3000** in your browser.

## How It Works

### Email Flow

1. Send an email with attachments (PDF, JPG, PNG, DOCX) to your configured inbox
2. The server polls the inbox every 5 minutes (configurable via `EMAIL_POLL_MINUTES`)
3. Each attachment is:
   - Saved to the `uploads/` directory
   - Text is extracted (PDF parse, DOCX parse, or OCR for images)
   - Classified into an Australian tax return category using keyword matching
4. Documents appear in the web UI under their classified category

### Manual Upload

Click "Upload Document" in the web UI. You can optionally pre-select a category or let it auto-detect.

### Classification

The classifier scores each category by counting keyword matches in the extracted text. For example:
- A document containing "salary", "payg", "employer" would be classified as **Income > Salary & Wages**
- A document with "dividend", "franking credit" would be **Income > Dividends**
- A receipt mentioning "home office", "internet expense" would be **Deductions > Home Office**

If confidence is too low, the document is marked **Uncategorised** for manual review.

## Project Structure

```
/server
  /db              - Database layer (sql.js WebAssembly SQLite)
  /routes          - Express route definitions
  /controllers     - Request handlers
  /services        - File storage and text extraction
  /email           - IMAP email service and processor
  /classification  - Category definitions and classifier
  index.js         - Server entry point with cron scheduler
  seed.js          - Database seeder
/client
  /public          - HTML, CSS
  /src             - Frontend JavaScript
/uploads           - Stored document files (gitignored)
/data              - SQLite database file (gitignored)
```

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/documents` | List documents (with filters: category, source, search) |
| GET | `/api/documents/:id` | Get document details |
| GET | `/api/documents/:id/text` | Get extracted text |
| GET | `/api/documents/:id/download` | Download file |
| GET | `/api/documents/stats` | Dashboard statistics |
| POST | `/api/documents` | Upload document (multipart form) |
| PUT | `/api/documents/:id/reclassify` | Change document category |
| DELETE | `/api/documents/:id` | Delete document |
| GET | `/api/categories` | List all tax categories with counts |
| GET | `/api/categories/:slug` | Get single category |
| GET | `/api/ingestion/status` | Email service status |
| GET | `/api/ingestion/logs` | Ingestion event log |
| POST | `/api/ingestion/check` | Trigger manual email check |

## Windows ARM64

This project uses **sql.js** (WebAssembly) instead of better-sqlite3, so it works on Windows ARM64 without needing C++ build tools. All other dependencies (pdf-parse, mammoth, tesseract.js) are also pure JavaScript/WebAssembly.
