import 'dotenv/config';
import crypto from 'node:crypto';
import { mkdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import mongoose from 'mongoose';
import bcrypt from 'bcrypt';
import sharp from 'sharp';
import app from '../app.js';
import { connectDatabase } from '../config/db.js';
import { validateEnvironment } from '../config/env.js';
import { uploadDir, saveImages } from '../middleware/upload.js';
import { isCloudImageUrl } from '../config/cloudinary.js';
import User from '../models/User.js';
import Product from '../models/Product.js';
import { sellers, inventory } from './inventory.js';
import sources from './image-sources.json' with { type: 'json' };

const objectId = key => new mongoose.Types.ObjectId(crypto.createHash('sha256').update('recircuit-demo-v1:'+key).digest('hex').slice(0,24));
const emailFor = index => `seller-${index+1}@demo.recircuit.invalid`;
const userIds=sellers.map((_,index)=>objectId('seller:'+index));
const productIds=inventory.map((_,index)=>objectId('product:'+index));
const userAgent='ReCircuitSeed/1.0 (educational marketplace demo)';
async function getImage(source) {
 const url=new URL(source.url);
 if(url.protocol!=='https:' || !['upload.wikimedia.org','thumb.wikimedia.org'].includes(url.hostname)) throw new Error('Image URL is not a Wikimedia upload URL.');
 if(!/^CC (BY|BY-SA) (2\.0|3\.0|4\.0)$|^CC0$/.test(source.license)||!source.author||!source.page||!source.licenseUrl) throw new Error('Image attribution or open license is missing.');
 let response;
 for(let attempt=0;attempt<3;attempt++){
  response=await fetch(url,{headers:{'User-Agent':userAgent},signal:AbortSignal.timeout(30000)});
  if(response.status!==429 && response.status<500)break;
  if(attempt<2)await new Promise(resolve=>setTimeout(resolve,(attempt+1)*2000));
 }
 if(!response?.ok)throw new Error('Image download failed with HTTP '+response?.status);
 if(!/^image\/(jpeg|png|webp)(;|$)/i.test(response.headers.get('content-type')||''))throw new Error('Image response has an unsupported content type.');
 const size=Number(response.headers.get('content-length')||0);if(size>10*1024*1024)throw new Error('Image response is too large.');
 const bytes=Buffer.from(await response.arrayBuffer());if(!bytes.length||bytes.length>10*1024*1024)throw new Error('Image response is empty or too large.');
 const image=sharp(bytes,{limitInputPixels:25000000,failOn:'warning'});const meta=await image.metadata();if(!['jpeg','png','webp'].includes(meta.format)||!meta.width||!meta.height)throw new Error('Image is not a valid photograph.');
 return image.rotate().resize({width:1000,height:1000,fit:'inside',withoutEnlargement:true}).webp({quality:85}).toBuffer();
}
async function main(){
 if(sellers.length!==5||inventory.length!==20)throw new Error('Demo inventory must contain exactly five sellers and 20 products.');
 const {mongoUri,dnsServers}=validateEnvironment(process.env);await connectDatabase(mongoUri,dnsServers);
 await User.init();
 const existingUsers=await User.find({$or:[{_id:{$in:userIds}},{email:{$in:sellers.map((_,i)=>emailFor(i))}}]}).select('email fullName').lean();
 for(const user of existingUsers){const i=userIds.findIndex(id=>id.equals(user._id));if(i<0||user.email!==emailFor(i)||user.fullName!=='[DEMO] '+sellers[i][0])throw new Error('A demo seller ID or email conflicts with an existing account; no existing records were changed.');}
 const existingProducts=await Product.find({_id:{$in:productIds}}).lean();
 for(const product of existingProducts){const i=productIds.findIndex(id=>id.equals(product._id));if(i<0||product.name!=='[DEMO] '+inventory[i][0]||!product.seller.equals(userIds[i%5]))throw new Error('A demo product ID conflicts with an existing listing; no existing records were changed.');}
 const existingMap=new Map(existingProducts.map(item=>[String(item._id),item]));const downloads=new Map();
 for(let i=0;i<inventory.length;i++){
  const existing=existingMap.get(String(productIds[i]));
  if(existing){if(!Array.isArray(existing.images)||!existing.images.length)throw new Error('An existing demo listing has no image: '+inventory[i][0]);const image=existing.images[0];let bytes;if(/^\/uploads\/[0-9a-f-]{36}\.webp$/.test(image))bytes=await readFile(path.join(uploadDir,path.basename(image)));else if(isCloudImageUrl(image)){const response=await fetch(image,{signal:AbortSignal.timeout(20000)});if(!response.ok)throw new Error('Cloudinary image could not be loaded.');bytes=Buffer.from(await response.arrayBuffer());}else throw new Error('An existing demo listing has an unsupported image.');await sharp(bytes,{limitInputPixels:25000000}).metadata();continue;}
  const source=sources[inventory[i][13]];if(!source)throw new Error('Missing image attribution: '+inventory[i][0]);
  console.log('Checking image '+(i+1)+'/20: '+inventory[i][0]);downloads.set(i,await getImage(source));
 }
 await mkdir(uploadDir,{recursive:true});
 for(let i=0;i<sellers.length;i++){
  if(existingUsers.some(u=>u._id.equals(userIds[i])))continue;
  const [name,college,department,academicYear,city]=sellers[i];
  const passwordHash=await bcrypt.hash(crypto.randomBytes(32).toString('hex'),12);
  await User.create({_id:userIds[i],fullName:'[DEMO] '+name,email:emailFor(i),passwordHash,college,department,academicYear,city,role:'student'});
 }
 for(let i=0;i<inventory.length;i++){
  if(existingMap.has(String(productIds[i])))continue;
  const [name,category,brandModel,originalPrice,sellingPrice,condition,functionalStatus,usageDuration,description,originalProjectName,accessories,itemType,negotiable]=inventory[i];
  const [image]=await saveImages([{buffer:downloads.get(i),mimetype:'image/webp'}]);
  await Product.create({_id:productIds[i],seller:userIds[i%5],name:'[DEMO] '+name,category,brandModel,originalPrice,sellingPrice,savingsPercentage:Math.round((originalPrice-sellingPrice)/originalPrice*100),condition,functionalStatus,usageDuration,description:'DEMO LISTING — fictional item, not available for purchase. Image is representative. '+description,originalProjectName,accessories,itemType,negotiable,images:[image],college:sellers[i%5][1],city:sellers[i%5][4],status:'Available'});
 }
 const products=await Product.find({_id:{$in:productIds}}).lean();if(products.length!==20)throw new Error('Not all demo products could be verified.');
 const server=app.listen(0,'127.0.0.1');await new Promise((resolve,reject)=>{server.once('listening',resolve);server.once('error',reject)});
 try{for(const product of products){const image=product.images[0];const target=isCloudImageUrl(image)?image:`http://127.0.0.1:${server.address().port}${image}`;const response=await fetch(target);if(!response.ok||!response.headers.get('content-type')?.startsWith('image/webp'))throw new Error('Stored image could not be served: '+product.name);const bytes=Buffer.from(await response.arrayBuffer());await sharp(bytes).metadata();}console.log('Verified five demo sellers, 20 demo listings, and 20 served images.');}
 finally{await new Promise(resolve=>server.close(resolve));}
}
try{await main()}catch(error){const message=String(error.message||'Unknown error');let redacted=message;for(const key of ['MONGODB_URI','JWT_SECRET','CLOUDINARY_API_KEY','CLOUDINARY_API_SECRET'])if(process.env[key])redacted=redacted.replaceAll(process.env[key],'[redacted]');redacted=redacted.replace(/(mongodb(?:\+srv)?:\/\/)[^\s/]+@/gi,'$1[redacted]@');console.error('Seed failed:',redacted);process.exitCode=1}finally{await mongoose.disconnect()}
