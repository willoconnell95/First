const fs = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');

const UPLOADS_DIR = path.join(__dirname, '../../uploads');

// Ensure uploads directory exists
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

/**
 * Save a file buffer to the uploads directory.
 * Returns { filename, filePath, size }
 */
function saveFile(buffer, originalName) {
  const ext = path.extname(originalName).toLowerCase();
  const filename = uuidv4() + ext;
  const filePath = path.join(UPLOADS_DIR, filename);

  fs.writeFileSync(filePath, buffer);

  return {
    filename,
    filePath,
    size: buffer.length
  };
}

/**
 * Get the full path for a stored file.
 */
function getFilePath(filename) {
  return path.join(UPLOADS_DIR, filename);
}

/**
 * Delete a stored file.
 */
function deleteFile(filename) {
  const filePath = path.join(UPLOADS_DIR, filename);
  if (fs.existsSync(filePath)) {
    fs.unlinkSync(filePath);
    return true;
  }
  return false;
}

/**
 * Get MIME type from file extension.
 */
function getMimeType(filename) {
  const ext = path.extname(filename).toLowerCase();
  const types = {
    '.pdf': 'application/pdf',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.png': 'image/png',
    '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    '.doc': 'application/msword',
    '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    '.csv': 'text/csv',
    '.txt': 'text/plain',
  };
  return types[ext] || 'application/octet-stream';
}

module.exports = { saveFile, getFilePath, deleteFile, getMimeType, UPLOADS_DIR };
