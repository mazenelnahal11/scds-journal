import { readFile, writeFile, mkdir } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
const root=new URL("../",import.meta.url);
await mkdir(new URL(".local-data/",root),{recursive:true});
const file=new URL(".env.local",root);
let content=await readFile(file,"utf8").catch(()=>"");
for(const [key,value] of Object.entries({JOURNAL_LOCAL_MODE:"true",CITATION_AI_MODE:"concept",JOURNAL_EMAIL_ENABLED:"false",NEXT_PUBLIC_APP_URL:"http://127.0.0.1:3000",NEXTAUTH_URL:"http://127.0.0.1:3000"})){
 const line=key+"="+JSON.stringify(value);
 content=new RegExp("^"+key+"=", "m").test(content)?content.replace(new RegExp("^"+key+"=.*$","m"),line):content+"\n"+line;
}
await writeFile(file,content.trim()+"\n");
for(const args of [["scripts/setup-local.mjs"],["--env-file=.env.local","--import","tsx","scripts/seed-presentation.ts"]]){
 const result=spawnSync(process.execPath,args,{cwd:fileURLToPath(root),stdio:"inherit"});
 if(result.status)process.exit(result.status);
}
