import fs from 'fs/promises';
import path from 'path';

// Removes an uploaded image; a failure is only logged, so it never hides the outcome of the request
export async function deleteImage(pathImg) {
  if (!pathImg) return;
  const filePath = path.join(process.cwd(), pathImg);
  try {
    await fs.unlink(filePath);
  } catch (fsErr) {
    console.error(`Failed to delete file ${filePath}:`, fsErr);
  }
}
