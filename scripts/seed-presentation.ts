import { readFile, writeFile, mkdir } from "node:fs/promises";
import bcrypt from "bcryptjs";
import { db } from "../lib/db";
import { localMode } from "../lib/local-mode";
import { localStorageHandler } from "../lib/local-storage";
import { submissionsRouter } from "../server/routers/submissions";
import { editorialRouter } from "../server/routers/editorial";
import { reviewsRouter } from "../server/routers/reviews";
import { presentationPdf } from "./presentation-pdf";
import { RESEARCH_CLUSTERS } from "../lib/journal";
import type { UserRole } from "../server/trpc";

async function main(){
 if(!localMode()||!process.env.LOCAL_DATABASE_URL?.startsWith("file:")||process.env.JOURNAL_EMAIL_ENABLED!=="false")throw new Error("Use npm run demo:setup for the local email-free presentation profile.");
 const accounts=[
  {email:"author@scds.test",password:"BadyaAuthor!2026",role:"AUTHOR",name:"Demo Author"},
  {email:"reviewer1@scds.test",password:"BadyaReview1!2026",role:"REVIEWER",name:"Demo Reviewer One"},
  {email:"reviewer2@scds.test",password:"BadyaReview2!2026",role:"REVIEWER",name:"Demo Reviewer Two"},
  {email:"sectioneditor@scds.test",password:"BadyaSection!2026",role:"SECTION_EDITOR",name:"Demo Section Editor"},
  {email:"editor@scds.test",password:"BadyaEditor!2026",role:"EDITOR_IN_CHIEF",name:"Demo Editor-in-Chief"},
  {email:"admin@scds.test",password:"BadyaAdmin!2026",role:"ADMIN",name:"Demo Administrator"},
 ];
 const users=[];
 for(const a of accounts){
  const data={name:a.name,role:a.role,passwordHash:await bcrypt.hash(a.password,12),affiliation:"Badya University - presentation account",isActive:true,deletedAt:null,emailVerified:new Date()};
  users.push(await db.user.upsert({where:{email:a.email},create:{email:a.email,...data},update:data}));
 }
 const [author,reviewerA,reviewerB,section,editor]=users;
 let cluster;
 for(let index=0;index<RESEARCH_CLUSTERS.length;index++){
  const area=RESEARCH_CLUSTERS[index];const row=await db.researchCluster.upsert({where:{slug:area.slug},update:{},create:{...area,sortOrder:index}});
  if(index===0)cluster=row;
 }
 await db.sectionEditorArea.upsert({where:{userId_clusterId:{userId:section.id,clusterId:cluster!.id}},update:{},create:{userId:section.id,clusterId:cluster!.id}});
 const ctx=(user:typeof author)=>({db,session:{user:{id:user.id,email:user.email,name:user.name,role:user.role as UserRole},expires:"2099-01-01"}});
 const authorApi=submissionsRouter.createCaller(ctx(author));const editorial=editorialRouter.createCaller(ctx(editor));
 const folder=new URL("../.local-data/",import.meta.url);await mkdir(folder,{recursive:true});
 const manifestFile=new URL("presentation-manifest.json",folder);
 let manifest:Record<string,{id:string;title:string;status:string;articlePath?:string}>={};
 try{manifest=JSON.parse(await readFile(manifestFile,"utf8"));}catch{}
 async function create(key:string,title:string,stage:string){
  const saved=manifest[key];
  if(saved){const existing=await db.submission.findFirst({where:{id:saved.id,submittedById:author.id,deletedAt:null}});if(existing){
    saved.status=existing.status;
    if(stage==="PUBLISHED" && existing.status==="ACCEPTED"){
      const article=await editorial.publishArticle({submissionId:existing.id,pdfUrl:existing.manuscriptUrl!});
      saved.status="PUBLISHED";saved.articlePath="/article/"+article.id;
    }
    await writeFile(manifestFile,JSON.stringify(manifest,null,2));return;
  }}
  const draft=await authorApi.create({title,abstract:"This presentation sample demonstrates a complete journal workflow for the School of Computing and Data Science at Badya University. It provides meaningful manuscript metadata, a readable PDF and clear peer-review states for the local classroom demonstration.",keywords:["citation evidence","journal workflow","trustworthy AI"],articleType:"RESEARCH_ARTICLE",clusterId:cluster!.id,authors:[{name:author.name,email:author.email,affiliation:author.affiliation||"Badya University",isCorresponding:true,order:1}]});
  const id=draft.submissionId;manifest[key]={id,title,status:"DRAFT"};await writeFile(manifestFile,JSON.stringify(manifest,null,2));
  if(stage!=="DRAFT"){
   const bytes=presentationPdf(title);
   const upload=await localStorageHandler(new Request(draft.uploadUrl,{method:"PUT",headers:{"Content-Type":"application/pdf"},body:new Uint8Array(bytes)}));
   if(upload.status!==200)throw new Error("Presentation PDF upload failed");
   await authorApi.confirmUpload({submissionId:id});await authorApi.submit({submissionId:id});
  }
  if(["INVITED","ACCEPTED","PUBLISHED"].includes(stage)){
   for(const reviewer of [reviewerA,reviewerB]){
    const invitation=await editorial.assignReviewer({submissionId:id,reviewerId:reviewer.id});
    if(stage!=="INVITED"){
     const api=reviewsRouter.createCaller(ctx(reviewer));await api.respondToInvitation({token:invitation.invitationToken!,accept:true});
     await api.submitReview({reviewId:invitation.id,decision:"ACCEPT",commentsToAuthor:"This presentation review demonstrates constructive feedback and structured evaluation of the sample manuscript for the classroom journal workflow.",confidentialComments:"Presentation sample reviewed using the classroom demonstration rubric.",scores:{originality:4,technicalQuality:4,clarity:5,significance:4,references:4}});
    }
   }
  }
  if(["ACCEPTED","PUBLISHED"].includes(stage))await editorial.sendDecision({submissionId:id,decision:"ACCEPT",decisionLetter:"The presentation sample has completed two independent demonstration reviews and is accepted for the local publication workflow."});
  if(stage==="PUBLISHED"){
   const paper=await db.submission.findUniqueOrThrow({where:{id}});
   const article=await editorial.publishArticle({submissionId:id,pdfUrl:paper.manuscriptUrl!});
   manifest[key].articlePath="/article/"+article.id;
  }
  manifest[key].status=(await db.submission.findUniqueOrThrow({where:{id}})).status;
  await writeFile(manifestFile,JSON.stringify(manifest,null,2));
 }
 await create("draft","Demo: Citation Evidence Auditing - Draft","DRAFT");
 await create("submitted","Demo: Source Evidence Quality - Reviewer Assignment","SUBMITTED");
 await create("invited","Demo: Explainable Citation Assessment - Review Invitations","INVITED");
 await create("accepted","Demo: Trustworthy Editorial Support - Ready to Publish","ACCEPTED");
 await create("published","Demo: Scientific Citation Review - Published Example","PUBLISHED");
 await writeFile(new URL("presentation-accounts.json",folder),JSON.stringify(accounts,null,2));
 const rows=["# Presentation accounts","","| Role | Email | Password |","|---|---|---|",...accounts.map(a=>`| ${a.role} | ${a.email} | ${a.password} |`),"","The local presentation profile uses instant signup and in-app reviewer invitations."];
 await writeFile(new URL("presentation-accounts.md",folder),rows.join("\n"));
 console.log("Presentation ready: six accounts and five manuscript scenarios. Credentials: .local-data/presentation-accounts.md");
}
main().catch(error=>{console.error(error.message);process.exitCode=1;}).finally(()=>db.$disconnect());

