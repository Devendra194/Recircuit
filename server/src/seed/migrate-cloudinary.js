import 'dotenv/config';
import crypto from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import mongoose from 'mongoose';
import sharp from 'sharp';
import { connectDatabase } from '../config/db.js';
import { validateEnvironment } from '../config/env.js';
import { cloudinaryClient, isCloudImageUrl, uploadCloudImage } from '../config/cloudinary.js';
import { uploadDir } from '../middleware/upload.js';
import Product from '../models/Product.js';
import { inventory } from './inventory.js';
const objectId = key => new mongoose.Types.ObjectId(crypto.createHash('sha256').update('recircuit-demo-v1:'+key).digest('hex').slice(0,24));
async function verifyCloudImage(url){
 if(!isCloudImageUrl(url))throw new Error('Cloudinary URL does not belong to the configured account.');
 let lastError;
 for(let attempt=0;attempt<4;attempt++){
  try{const response=await fetch(url,{signal:AbortSignal.timeout(20000)});if(!response.ok)throw new Error('Image delivery returned HTTP '+response.status);if(!/^image\/(webp|jpeg|png)(;|$)/i.test(response.headers.get('content-type')||''))throw new Error('Unexpected image content type.');const bytes=Buffer.from(await response.arrayBuffer());if(!bytes.length||bytes.length>10*1024*1024)throw new Error('Unexpected image size.');const meta=await sharp(bytes,{limitInputPixels:25000000}).metadata();if(!['webp','jpeg','png'].includes(meta.format))throw new Error('Invalid delivered image.');return}catch(error){lastError=error;if(attempt<3)await new Promise(resolve=>setTimeout(resolve,1000*(attempt+1)))}
 }
 throw lastError;
}
async function main(){
 const {mongoUri,dnsServers}=validateEnvironment(process.env);if(!cloudinaryClient())throw new Error('Set Cloudinary credentials in server/.env before migration.');
 await connectDatabase(mongoUri,dnsServers);
 const ids=inventory.map((_,i)=>objectId('product:'+i));const products=await Product.find({_id:{$in:ids}}).lean();if(products.length!==inventory.length)throw new Error('Expected all 20 seeded demo products; migration stopped.');
 const jobs=[];
 for(let i=0;i<ids.length;i++){
  const product=products.find(p=>p._id.equals(ids[i]));if(!product||product.name!=='[DEMO] '+inventory[i][0]||!product.seller.equals(objectId('seller:'+(i%5))))throw new Error('A demo listing has changed or conflicts with existing data.');
  if(!Array.isArray(product.images)||!product.images.length)throw new Error('A demo listing has no image.');
  const images=[];
  for(const image of product.images){
   if(isCloudImageUrl(image)){await verifyCloudImage(image);images.push({url:image});continue;}
   if(!/^\/uploads\/[0-9a-f-]{36}\.webp$/.test(image))throw new Error('A demo listing has an unsupported image reference.');
   const bytes=await readFile(path.join(uploadDir,path.basename(image)));if(!bytes.length||bytes.length>10*1024*1024)throw new Error('A local image has an invalid size.');const meta=await sharp(bytes,{limitInputPixels:25000000}).metadata();if(meta.format!=='webp')throw new Error('A local image is not valid WebP.');
   images.push({bytes,publicId:'recircuit/demo/'+crypto.createHash('sha256').update(bytes).digest('hex')});
  }
  jobs.push({product,images});
 }
 const uploaded=new Map();
 for(const job of jobs)for(const image of job.images)if(image.bytes&&!uploaded.has(image.publicId)){
  const url=await uploadCloudImage(image.bytes,image.publicId);await verifyCloudImage(url);uploaded.set(image.publicId,url);console.log('Verified Cloudinary image',uploaded.size);
 }
 let updated=0;
 for(const {product,images} of jobs){const urls=images.map(image=>image.url||uploaded.get(image.publicId));if(urls.every((url,i)=>url===product.images[i]))continue;
  const result=await Product.updateOne({_id:product._id,__v:product.__v,images:product.images},{$set:{images:urls},$inc:{__v:1}});
  if(result.modifiedCount!==1)throw new Error('A listing changed during migration; rerun to retry safely.');updated++;
 }
 console.log(`Verified ${jobs.length} demo listings; updated ${updated}. Local files were retained.`);
}
try{await main()}catch(error){const message=String(error.message||'Unknown error');let redacted=message;for(const key of ['MONGODB_URI','JWT_SECRET','CLOUDINARY_API_KEY','CLOUDINARY_API_SECRET'])if(process.env[key])redacted=redacted.replaceAll(process.env[key],'[redacted]');redacted=redacted.replace(/(mongodb(?:\+srv)?:\/\/)[^\s/]+@/gi,'$1[redacted]@');console.error('Migration failed:',redacted);process.exitCode=1}finally{await mongoose.disconnect()}
