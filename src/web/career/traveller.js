// Both offline renderers expect the same 24-float interleaved skinned vertex.
function unpackTokichiro(mesh){
 const bytes=Uint8Array.fromBase64?Uint8Array.fromBase64(mesh.packed):Uint8Array.from(atob(mesh.packed),c=>c.charCodeAt(0))
 const v=new DataView(bytes.buffer),out=new Float32Array(bytes.length/22*24)
 for(let p=0,i=0;p<bytes.length;p+=22,i+=24){
  for(let k=0;k<3;k++){
   out[i+k]=v.getInt16(p+k*2,true)/12000
   out[i+3+k]=v.getInt8(p+6+k)/127
  }
  out[i+6]=v.getUint16(p+10,true)/65535
  out[i+7]=v.getUint16(p+12,true)/65535
  const sum=bytes[p+18]+bytes[p+19]+bytes[p+20]+bytes[p+21]
  if(!sum)throw Error('藤吉郎蒙皮权重缺失')
  for(let k=0;k<4;k++){
   out[i+k+8]=bytes[p+14+k]
   out[i+k+12]=bytes[p+18+k]/sum
  }
  out[i+16]=1
 }
 return out
}
