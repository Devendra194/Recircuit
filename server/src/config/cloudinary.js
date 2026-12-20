import { v2 as cloudinary } from 'cloudinary';

export function cloudinaryConfig(env=process.env) {
 const values=['CLOUDINARY_CLOUD_NAME','CLOUDINARY_API_KEY','CLOUDINARY_API_SECRET'].map(key=>env[key]?.trim()||'');
 if(values.some(Boolean)&&!values.every(Boolean))throw new Error('All three Cloudinary credentials must be set together.');
 if(!values.some(Boolean)){if(env.NODE_ENV==='production')throw new Error('Cloudinary credentials are required in production.');return null;}
 if(!/^[a-zA-Z0-9_-]+$/.test(values[0]))throw new Error('Invalid CLOUDINARY_CLOUD_NAME.');
 return {cloud_name:values[0],api_key:values[1],api_secret:values[2],secure:true};
}
export function cloudinaryClient(){const config=cloudinaryConfig();if(!config)return null;cloudinary.config(config);return cloudinary;}
export async function uploadCloudImage(buffer,publicId){
 const client=cloudinaryClient();if(!client)throw new Error('Cloudinary credentials are not configured.');
 return new Promise((resolve,reject)=>{const stream=client.uploader.upload_stream({resource_type:'image',public_id:publicId,overwrite:false,format:'webp'},(err,result)=>{if(err)return reject(err);if(!result?.secure_url||!isCloudImageUrl(result.secure_url))return reject(new Error('Cloudinary did not return a valid secure image URL.'));resolve(result.secure_url)});stream.on('error',reject);stream.end(buffer)});
}
export function isCloudImageUrl(value){try{const config=cloudinaryConfig();if(!config)return false;const url=new URL(value);return url.protocol==='https:'&&url.hostname==='res.cloudinary.com'&&!url.username&&!url.password&&!url.port&&!url.search&&!url.hash&&url.pathname.startsWith('/'+config.cloud_name+'/image/upload/')&&/\.(?:webp|jpg|jpeg|png)$/i.test(url.pathname)}catch{return false}}
export function ownedCloudPublicId(value){try{if(!isCloudImageUrl(value))return null;const url=new URL(value);const config=cloudinaryConfig();const prefix='/'+config.cloud_name+'/image/upload/';const relative=url.pathname.slice(prefix.length).replace(/^v\d+\//,'');const match=/^recircuit\/products\/([0-9a-f-]{36})\.webp$/.exec(relative);return match?'recircuit/products/'+match[1]:null}catch{return null}}
