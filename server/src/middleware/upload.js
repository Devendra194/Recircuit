import multer from 'multer';
import sharp from 'sharp';
import { randomUUID } from 'node:crypto';
import { mkdir, writeFile, unlink } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cloudinaryClient, uploadCloudImage, ownedCloudPublicId } from '../config/cloudinary.js';
export const uploadDir = fileURLToPath(new URL('../../uploads/', import.meta.url));
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024, files: 5, fields: 20, fieldSize: 16 * 1024, parts: 25 }, fileFilter: (_req, file, cb) => { if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)) return cb(Object.assign(new Error('Unsupported image format.'), {status:400})); cb(null,true); } });
export function parseImages(req, res, next) {
 if (!req.is('multipart/form-data')) return res.status(415).json({ error: 'Use multipart form data for product listings.' });
 upload.array('images', 5)(req, res, error => { if (error) return res.status(400).json({ error: error instanceof multer.MulterError ? 'Upload up to 5 images, each no larger than 5 MB.' : 'Unsupported image format.' }); next(); });
}
export async function saveImages(files) {
 const saved = [];
 try {
  const client=cloudinaryClient();if(!client)await mkdir(uploadDir,{recursive:true});
  for (const file of files) {
   let output;
   try { const image = sharp(file.buffer, { limitInputPixels: 25000000, failOn: 'warning', animated: false }); const metadata = await image.metadata(); if (!['jpeg','png','webp'].includes(metadata.format) || 'image/' + metadata.format !== file.mimetype || (metadata.pages || 1) !== 1) throw new Error('Invalid image'); output = await image.rotate().webp({ quality: 85 }).toBuffer(); }
   catch { const error = new Error('Images must be valid JPEG, PNG, or WebP files, up to 25 megapixels.'); error.status = 400; throw error; }
   const name=randomUUID();
   if(client)saved.push(await uploadCloudImage(output,'recircuit/products/'+name));
   else{await writeFile(path.join(uploadDir,name+'.webp'),output,{flag:'wx'});saved.push('/uploads/'+name+'.webp');}
  }
  return saved;
 } catch (error) { await deleteImages(saved); throw error; }
}
export async function deleteImages(images) {
 await Promise.all(images.map(async image=>{
  if(/^\/uploads\/[0-9a-f-]{36}\.webp$/.test(image)){try{await unlink(path.join(uploadDir,path.basename(image)))}catch(error){if(error.code!=='ENOENT')console.error('Could not remove an uploaded image.')}return;}
  const id=ownedCloudPublicId(image);if(!id)return;
  try{await cloudinaryClient().uploader.destroy(id,{resource_type:'image',invalidate:true})}catch{console.error('Could not remove a Cloudinary product image.')}
 }));
}
