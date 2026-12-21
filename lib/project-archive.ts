export type ProjectArchiveFile = { path: string; content: string };
export const MAX_PROJECT_FILES = 500;
export const MAX_PROJECT_BYTES = 30 * 1024 * 1024;
const MAX_SOURCE_FILE_BYTES = 2 * 1024 * 1024;
function safePath(path:string){
  const normalized=path.replace(/\\/g,"/");
  if(!normalized||normalized.startsWith("/")||/^[A-Za-z]:/.test(normalized)||normalized.split("/").includes(".."))return false;
  if(/(^|\/)(node_modules|\.git|\.next|\.vercel|\.firebase|dist|build|coverage|vendor|\.turbo|\.cache)(\/|$)/i.test(normalized))return false;
  return true;
}
function supported(path:string){
  const name=path.split("/").pop()?.toLowerCase()??path.toLowerCase();
  const ext=(name==="dockerfile"||name.startsWith("dockerfile."))?"dockerfile":name==="makefile"?"makefile":name.startsWith(".env")?"env":name.split(".").pop()??"";
  return new Set(["html","htm","css","js","jsx","mjs","cjs","ts","tsx","json","jsonc","md","mdx","txt","py","java","go","rs","php","rb","sh","bash","sql","xml","svg","yaml","yml","toml","ini","conf","env","dockerfile","makefile","gitignore","editorconfig","properties","graphql","gql","lock","vue","svelte","astro","dart","kt","kts","swift","c","h","cpp","hpp","cs","ex","exs","scala","tf","hcl","mod","sum","gradle","csproj","props","targets"]).has(ext);
}
async function inflateRaw(data:Uint8Array){
  const stream=new Blob([data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength) as ArrayBuffer]).stream().pipeThrough(new DecompressionStream("deflate-raw" as unknown as CompressionFormat));
  const reader=stream.getReader();
  const chunks:Uint8Array[]=[];
  let total=0;
  try{
    while(true){
      const {done,value}=await reader.read();
      if(done)break;
      total+=value.byteLength;
      if(total>MAX_SOURCE_FILE_BYTES){
        await reader.cancel();
        throw new Error("A ZIP entry expands beyond the 2 MB per-file safety limit.");
      }
      chunks.push(value);
    }
  }finally{reader.releaseLock();}
  const output=new Uint8Array(total);
  let offset=0;
  for(const chunk of chunks){output.set(chunk,offset);offset+=chunk.byteLength;}
  return output;
}
export async function readZipProject(file:File):Promise<{files:ProjectArchiveFile[];skippedFiles:number}>{
  if(file.size>MAX_PROJECT_BYTES)throw new Error("ZIP archive exceeds the 30 MB compressed upload limit.");
  const buffer=await file.arrayBuffer(),view=new DataView(buffer),bytes=new Uint8Array(buffer);
  let eocd=-1;
  for(let offset=Math.max(0,bytes.length-22-65535);offset<=bytes.length-22;offset++)if(view.getUint32(offset,true)===0x06054b50)eocd=offset;
  if(eocd<0)throw new Error("This ZIP archive is invalid or uses an unsupported ZIP format.");
  const entryCount=view.getUint16(eocd+10,true),centralOffset=view.getUint32(eocd+16,true);
  if(entryCount===0xffff||centralOffset===0xffffffff)throw new Error("ZIP64 archives are not supported yet. Upload a standard ZIP archive or choose the project folder.");
  if(entryCount>5000)throw new Error("This ZIP archive contains too many directory entries.");
  const decoder=new TextDecoder("utf-8"),files:ProjectArchiveFile[]=[];let skippedFiles=0,totalUncompressed=0,cursor=centralOffset;
  for(let index=0;index<entryCount;index++){
    if(cursor+46>bytes.length||view.getUint32(cursor,true)!==0x02014b50)throw new Error("The ZIP central directory is damaged.");
    const flags=view.getUint16(cursor+8,true),method=view.getUint16(cursor+10,true),compressedSize=view.getUint32(cursor+20,true),uncompressedSize=view.getUint32(cursor+24,true),nameLength=view.getUint16(cursor+28,true),extraLength=view.getUint16(cursor+30,true),commentLength=view.getUint16(cursor+32,true),localOffset=view.getUint32(cursor+42,true);
    const name=decoder.decode(bytes.slice(cursor+46,cursor+46+nameLength));cursor+=46+nameLength+extraLength+commentLength;
    if(name.endsWith("/"))continue;
    if(!safePath(name)||!supported(name)||(flags&1)!==0||uncompressedSize>MAX_SOURCE_FILE_BYTES||compressedSize>MAX_SOURCE_FILE_BYTES||uncompressedSize===0xffffffff||localOffset===0xffffffff){skippedFiles++;continue;}
    totalUncompressed+=uncompressedSize;if(totalUncompressed>MAX_PROJECT_BYTES)throw new Error("The uncompressed project exceeds the 30 MB safety limit.");
    if(files.length>=MAX_PROJECT_FILES){skippedFiles++;continue;}
    if(method!==0&&method!==8){skippedFiles++;continue;}
    if(localOffset+30>bytes.length||view.getUint32(localOffset,true)!==0x04034b50){skippedFiles++;continue;}
    const localNameLength=view.getUint16(localOffset+26,true),localExtraLength=view.getUint16(localOffset+28,true),dataStart=localOffset+30+localNameLength+localExtraLength,dataEnd=dataStart+compressedSize;
    if(dataEnd>bytes.length){skippedFiles++;continue;}
    try{
      const compressed=bytes.slice(dataStart,dataEnd),decoded=method===0?compressed:await inflateRaw(compressed);
      if(decoded.byteLength!==uncompressedSize){skippedFiles++;continue;}
      const content=decoder.decode(decoded);if(content.includes("\u0000")){skippedFiles++;continue;}
      files.push({path:name,content});
    }catch{skippedFiles++;}
  }
  return{files,skippedFiles};
}
