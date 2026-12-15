import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import multer from 'multer';
import PDFDocument from 'pdfkit';
import path from 'path';
import fs from 'fs';
import { z } from 'zod';
import { prisma } from './prisma';
import { authenticate, allow, assertProjectAccess } from './middleware';
import { assertNoCycle, RuleError, validatePhaseCompletion, validateTaskStart } from './rules';
import { PhaseType, PhaseState, TaskState, Priority, SprintState } from '@prisma/client';

export const router = Router();
const uploadDir = process.env.UPLOAD_DIR || './uploads';
fs.mkdirSync(uploadDir, { recursive: true });
const allowedMimes = ['application/pdf','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','image/png','application/zip','application/x-zip-compressed'];
const storage = multer.diskStorage({ destination: uploadDir, filename: (_req,file,cb) => cb(null, `${Date.now()}-${Math.random().toString(36).slice(2)}${path.extname(file.originalname)}`) });
const upload = multer({ storage, limits: { fileSize: 10 * 1024 * 1024 }, fileFilter: (_req,file,cb) => cb(null, allowedMimes.includes(file.mimetype)) });
const safeUser = (m: any) => ({ id:m.id, name:m.name, email:m.email, role:m.role });

router.post('/auth/login', async (req,res,next) => {
  try {
    const parsed = z.object({ email:z.string().email(), password:z.string().min(1) }).parse(req.body);
    const account = await prisma.compte.findUnique({ where:{email:parsed.email}, include:{membre:true} });
    if (!account || !account.active || (account.lockedUntil && account.lockedUntil > new Date())) return res.status(401).json({code:'INVALID_CREDENTIALS',message:'Identifiants invalides ou compte temporairement verrouillé.'});
    const ok = await bcrypt.compare(parsed.password, account.passwordHash);
    if (!ok) {
      const attempts = account.failedAttempts + 1;
      await prisma.compte.update({where:{id:account.id},data:{failedAttempts:attempts,lockedUntil:attempts >= 5 ? new Date(Date.now()+15*60*1000) : null}});
      return res.status(401).json({code:'INVALID_CREDENTIALS',message:'Identifiants invalides.'});
    }
    await prisma.compte.update({where:{id:account.id},data:{failedAttempts:0,lockedUntil:null}});
    const token = jwt.sign({memberId:account.membreId,email:account.email,role:account.membre.role,processusId:account.membre.processusId},process.env.JWT_SECRET!,{expiresIn:(process.env.JWT_EXPIRES_IN || '8h') as any});
    res.json({token,user:safeUser(account.membre)});
  } catch(e){next(e);}
});
router.use(authenticate);

router.get('/me', async(req,res)=> {
  const m = await prisma.membre.findUnique({where:{id:req.user!.memberId}});
  res.json({user:m && safeUser(m)});
});

router.get('/comptes', allow('ADMIN'), async(_req,res)=> {
  const members = await prisma.membre.findMany({include:{account:true},orderBy:{createdAt:'desc'}});
  res.json(members.map(m=>({...safeUser(m),active:m.account?.active ?? false})));
});
router.post('/comptes', allow('ADMIN'), async(req,res,next)=> {
  try {
    const p=z.object({name:z.string().min(2),email:z.string().email(),password:z.string().min(10),role:z.enum(['ADMIN','CHEF_PROJET','MEMBRE','COMMANDITAIRE'])}).parse(req.body);
    const hash=await bcrypt.hash(p.password,12);
    const member=await prisma.membre.create({data:{name:p.name,email:p.email,role:p.role,processusId:req.user!.processusId,account:{create:{email:p.email,passwordHash:hash}}}});
    res.status(201).json(safeUser(member));
  } catch(e){next(e);}
});
router.patch('/comptes/:id', allow('ADMIN'), async(req,res,next)=> {
  try {
    const p=z.object({active:z.boolean().optional(),role:z.enum(['ADMIN','CHEF_PROJET','MEMBRE','COMMANDITAIRE']).optional()}).parse(req.body);
    const m=await prisma.membre.update({where:{id:req.params.id},data:{role:p.role,account:p.active===undefined?undefined:{update:{active:p.active}}}});
    res.json(safeUser(m));
  } catch(e){next(e);}
});

router.get('/projets', async(req,res)=> {
  const where:any={processusId:req.user!.processusId};
  if(req.user!.role!=='ADMIN') {
    where.OR=[{responsableId:req.user!.memberId},{phases:{some:{taches:{some:{assigneAId:req.user!.memberId}}}}}];
  }
  const projects=await prisma.projet.findMany({where,include:{responsable:true,sprints:{select:{id:true,name:true,etat:true,startsAt:true,endsAt:true}},phases:{include:{taches:true,livrables:true},orderBy:{ordre:'asc'}}},orderBy:{updatedAt:'desc'}});
  res.json(projects);
});
router.post('/projets', allow('ADMIN','CHEF_PROJET'), async(req,res,next)=> {
  try {
    const p=z.object({name:z.string().min(2),description:z.string().default(''),budget:z.number().nonnegative().default(0),responsableId:z.string().uuid().optional()}).parse(req.body);
    const responsableId=p.responsableId || req.user!.memberId;
    const member=await prisma.membre.findFirst({where:{id:responsableId,processusId:req.user!.processusId}});
    if(!member) return res.status(400).json({code:'INVALID_MANAGER',message:'Responsable invalide.'});
    const project=await prisma.projet.create({data:{
      name:p.name,description:p.description,budget:p.budget,responsableId,processusId:req.user!.processusId,
      phases:{create:[
        {name:'Idée',type:PhaseType.IDEE,ordre:1,etat:PhaseState.EN_COURS,idee:{create:{}}},
        {name:'Conception',type:PhaseType.CONCEPTION,ordre:2,etat:PhaseState.A_FAIRE,conception:{create:{}}},
        {name:'Réalisation',type:PhaseType.REALISATION,ordre:3,etat:PhaseState.A_FAIRE,realisation:{create:{}}}
      ]}
    },include:{responsable:true,phases:{orderBy:{ordre:'asc'}}}});
    res.status(201).json(project);
  }catch(e){next(e);}
});
router.get('/projets/:id', async(req,res)=> {
  if(!await assertProjectAccess(req.params.id,req.user!)) return res.status(403).json({code:'FORBIDDEN',message:'Accès à ce projet refusé.'});
  const p=await prisma.projet.findUnique({where:{id:req.params.id},include:{responsable:true,sprints:{include:{_count:{select:{taches:true}}},orderBy:{startsAt:'desc'}},phases:{include:{idee:true,conception:true,realisation:true,taches:{include:{assigneA:true,sprint:true,dependDe:{include:{dependDe:true}}}},livrables:true},orderBy:{ordre:'asc'}}}});
  if(!p) return res.status(404).json({message:'Projet introuvable.'});
  res.json(p);
});
router.post('/projets/:id/sprints', allow('ADMIN','CHEF_PROJET'), async(req,res,next)=> {
  try{
    const p=z.object({
      name:z.string().trim().min(2),
      goal:z.string().default(''),
      startsAt:z.coerce.date(),
      endsAt:z.coerce.date()
    }).parse(req.body);
    const project=await prisma.projet.findUnique({where:{id:req.params.id}});
    if(!project || project.processusId!==req.user!.processusId) return res.status(404).json({message:'Projet introuvable.'});
    if(!await assertProjectAccess(project.id,req.user!)) return res.status(403).json({message:'Accès refusé.'});
    if(project.archived) return res.status(409).json({message:'Projet archivé : lecture seule.'});
    if(p.endsAt<=p.startsAt) return res.status(400).json({code:'INVALID_SPRINT_DATES',message:'La date de fin doit être postérieure à la date de début.'});
    const sprint=await prisma.sprint.create({data:{...p,projetId:project.id},include:{_count:{select:{taches:true}}}});
    res.status(201).json(sprint);
  }catch(e){next(e);}
});
router.patch('/sprints/:id', allow('ADMIN','CHEF_PROJET'), async(req,res,next)=> {
  try{
    const p=z.object({
      name:z.string().trim().min(2).optional(),
      goal:z.string().optional(),
      startsAt:z.coerce.date().optional(),
      endsAt:z.coerce.date().optional(),
      etat:z.nativeEnum(SprintState).optional()
    }).parse(req.body);
    const sprint=await prisma.sprint.findUnique({where:{id:req.params.id},include:{projet:true}});
    if(!sprint || sprint.projet.processusId!==req.user!.processusId) return res.status(404).json({message:'Sprint introuvable.'});
    if(!await assertProjectAccess(sprint.projetId,req.user!)) return res.status(403).json({message:'Accès refusé.'});
    if(sprint.projet.archived) return res.status(409).json({message:'Projet archivé : lecture seule.'});
    const startsAt=p.startsAt || sprint.startsAt;
    const endsAt=p.endsAt || sprint.endsAt;
    if(endsAt<=startsAt) return res.status(400).json({code:'INVALID_SPRINT_DATES',message:'La date de fin doit être postérieure à la date de début.'});
    if(p.etat===SprintState.TERMINE && sprint.etat!==SprintState.TERMINE){
      const unfinished=await prisma.tache.count({where:{sprintId:sprint.id,etat:{not:TaskState.TERMINE}}});
      if(unfinished) return res.status(409).json({code:'SPRINT_HAS_UNFINISHED_TASKS',message:'Terminez ou réaffectez les tâches restantes avant de clôturer ce sprint.'});
    }
    const updated=await prisma.sprint.update({where:{id:sprint.id},data:p,include:{_count:{select:{taches:true}}}});
    res.json(updated);
  }catch(e){next(e);}
});
router.patch('/projets/:id', allow('ADMIN','CHEF_PROJET'), async(req,res,next)=> {
  try{
    if(!await assertProjectAccess(req.params.id,req.user!)) return res.status(403).json({message:'Accès refusé.'});
    const p=z.object({name:z.string().min(2).optional(),description:z.string().optional(),budget:z.number().nonnegative().optional(),archived:z.boolean().optional()}).parse(req.body);
    const result=await prisma.projet.update({where:{id:req.params.id},data:p});
    res.json(result);
  }catch(e){next(e);}
});
router.get('/projets/:id/dashboard', async(req,res)=> {
  if(!await assertProjectAccess(req.params.id,req.user!)) return res.status(403).json({message:'Accès refusé.'});
  const p=await prisma.projet.findUnique({where:{id:req.params.id},include:{responsable:true,phases:{include:{taches:true,livrables:true},orderBy:{ordre:'asc'}}}});
  if(!p) return res.status(404).json({message:'Projet introuvable.'});
  res.json({id:p.id,name:p.name,budget:p.budget,responsable:safeUser(p.responsable),phases:p.phases.map(ph=>({id:ph.id,name:ph.name,type:ph.type,etat:ph.etat,done:ph.taches.filter(t=>t.etat==='TERMINE').length,total:ph.taches.length,charge:ph.taches.reduce((a,t)=>a+t.charge,0),livrables:ph.livrables.length})),progress:p.phases.reduce((a,ph)=>a+ph.taches.filter(t=>t.etat==='TERMINE').length,0)/Math.max(1,p.phases.reduce((a,ph)=>a+ph.taches.length,0))*100});
});
router.patch('/phases/:id', allow('ADMIN','CHEF_PROJET'), async(req,res,next)=> {
  try{
    const p=z.object({problematique:z.string().optional(),objectifs:z.string().optional(),architecture:z.string().optional(),versionCible:z.string().optional()}).parse(req.body);
    const phase=await prisma.phase.findUnique({where:{id:req.params.id}});
    if(!phase) return res.status(404).json({message:'Phase introuvable.'});
    const data:any={};
    if(phase.type==='IDEE') data.idee={upsert:{create:{problematique:p.problematique||'',objectifs:p.objectifs||''},update:{problematique:p.problematique,objectifs:p.objectifs}}};
    if(phase.type==='CONCEPTION') data.conception={upsert:{create:{architecture:p.architecture||''},update:{architecture:p.architecture}}};
    if(phase.type==='REALISATION') data.realisation={upsert:{create:{versionCible:p.versionCible||''},update:{versionCible:p.versionCible}}};
    const result=await prisma.phase.update({where:{id:phase.id},data,include:{idee:true,conception:true,realisation:true}});
    res.json(result);
  }catch(e){next(e);}
});
router.post('/projets/:id/phases/:pid/validation', allow('ADMIN','CHEF_PROJET'), async(req,res,next)=> {
  try{
    if(!await assertProjectAccess(req.params.id,req.user!)) return res.status(403).json({message:'Accès refusé.'});
    const phase=await prisma.phase.findFirst({where:{id:req.params.pid,projetId:req.params.id}});
    if(!phase) return res.status(404).json({message:'Phase introuvable.'});
    await validatePhaseCompletion(phase.id);
    await prisma.$transaction([
      prisma.phase.update({where:{id:phase.id},data:{etat:PhaseState.TERMINE}}),
      prisma.phase.updateMany({where:{projetId:req.params.id,ordre:phase.ordre+1},data:{etat:PhaseState.EN_COURS}})
    ]);
    res.json({message:'Phase validée.',phaseId:phase.id});
  }catch(e){next(e);}
});
router.post('/phases/:id/taches', allow('ADMIN','CHEF_PROJET'), async(req,res,next)=> {
  try{
    const p=z.object({name:z.string().min(2),description:z.string().optional(),charge:z.number().positive(),priorite:z.nativeEnum(Priority).default(Priority.NORMALE),assigneAId:z.string().uuid().nullable().optional(),sprintId:z.string().uuid().nullable().optional(),dependDeIds:z.array(z.string().uuid()).default([])}).parse(req.body);
    const phase=await prisma.phase.findUnique({where:{id:req.params.id},include:{projet:true}});
    if(!phase) return res.status(404).json({message:'Phase introuvable.'});
    if(phase.projet.processusId!==req.user!.processusId) return res.status(404).json({message:'Phase introuvable.'});
    if(phase.projet.archived) return res.status(409).json({message:'Projet archivé : lecture seule.'});
    if(p.sprintId){
      const sprint=await prisma.sprint.findFirst({where:{id:p.sprintId,projetId:phase.projetId}});
      if(phase.type!==PhaseType.REALISATION || !sprint) return res.status(400).json({code:'INVALID_SPRINT',message:'Un sprint ne peut contenir que des tâches de la phase Réalisation du même projet.'});
      if(sprint.etat===SprintState.TERMINE) return res.status(409).json({message:'Impossible d’ajouter une tâche à un sprint terminé.'});
    }
    const task=await prisma.tache.create({data:{name:p.name,description:p.description||'',charge:p.charge,priorite:p.priorite,phaseId:phase.id,assigneAId:p.assigneAId||null,sprintId:p.sprintId||null,dependances:p.dependDeIds.length?{create:p.dependDeIds.map(id=>({dependDe:{connect:{id}}}))}:undefined},include:{assigneA:true,sprint:true}});
    res.status(201).json(task);
  }catch(e){next(e);}
});
router.patch('/taches/:id', async(req,res,next)=> {
  try{
    const task=await prisma.tache.findUnique({where:{id:req.params.id},include:{phase:{include:{projet:true}}}});
    if(!task) return res.status(404).json({message:'Tâche introuvable.'});
    const isManager=['ADMIN','CHEF_PROJET'].includes(req.user!.role);
    if(!isManager && task.assigneAId!==req.user!.memberId) return res.status(403).json({message:'Seul le responsable de la tâche peut modifier son état.'});
    if(task.phase.projet.archived) return res.status(409).json({message:'Projet archivé : lecture seule.'});
    const p=z.object({name:z.string().min(2).optional(),description:z.string().optional(),charge:z.number().positive().optional(),priorite:z.nativeEnum(Priority).optional(),assigneAId:z.string().uuid().nullable().optional(),sprintId:z.string().uuid().nullable().optional(),etat:z.nativeEnum(TaskState).optional(),dependDeIds:z.array(z.string().uuid()).optional()}).parse(req.body);
    if(p.sprintId){
      const sprint=await prisma.sprint.findFirst({where:{id:p.sprintId,projetId:task.phase.projetId}});
      if(task.phase.type!=='REALISATION' || !sprint) return res.status(400).json({code:'INVALID_SPRINT',message:'Un sprint ne peut contenir que des tâches de la phase Réalisation du même projet.'});
      if(sprint.etat===SprintState.TERMINE) return res.status(409).json({message:'Impossible d’affecter une tâche à un sprint terminé.'});
    }
    if(p.etat===TaskState.TERMINE && task.etat!==TaskState.EN_COURS) return res.status(409).json({code:'TASK_NOT_IN_PROGRESS',message:'Une tâche doit être en cours avant de pouvoir être terminée.'});
    if(p.etat==='EN_COURS' && task.etat!=='EN_COURS') await validateTaskStart(task.id);
    const updated=await prisma.$transaction(async tx=>{
      const t=await tx.tache.update({where:{id:task.id},data:{name:p.name,description:p.description,charge:p.charge,priorite:p.priorite,assigneAId:p.assigneAId,sprintId:p.sprintId,etat:p.etat}});
      if(p.etat && p.etat!==task.etat) await tx.taskHistory.create({data:{taskId:t.id,authorId:req.user!.memberId,oldState:task.etat,newState:p.etat}});
      if(p.dependDeIds) {
        await tx.tacheDependance.deleteMany({where:{tacheId:t.id}});
        for(const dep of p.dependDeIds){assertNoCycle(t.id,dep);await tx.tacheDependance.create({data:{tacheId:t.id,dependDeId:dep}});}
      }
      return tx.tache.findUnique({where:{id:t.id},include:{assigneA:true}});
    });
    res.json(updated);
  }catch(e){next(e);}
});
router.delete('/taches/:id', allow('ADMIN','CHEF_PROJET'), async(req,res)=> {
  await prisma.tache.delete({where:{id:req.params.id}}); res.status(204).end();
});
router.post('/phases/:id/livrables', upload.single('file'), async(req,res,next)=> {
  try{
    const phase=await prisma.phase.findUnique({where:{id:req.params.id},include:{projet:true}});
    if(!phase) return res.status(404).json({message:'Phase introuvable.'});
    if(!req.file) return res.status(400).json({message:'Fichier manquant ou format non autorisé (PDF, DOCX, XLSX, PNG, ZIP ; 10 Mo max).'});
    const doc=await prisma.livrable.create({data:{name:req.body.name||req.file.originalname,format:path.extname(req.file.originalname).slice(1).toUpperCase(),mimeType:req.file.mimetype,size:req.file.size,cheminFichier:req.file.filename,phaseId:phase.id,uploadedBy:req.user!.memberId}});
    res.status(201).json(doc);
  }catch(e){next(e);}
});
router.get('/livrables/:id/download', async(req,res)=> {
  const doc=await prisma.livrable.findUnique({where:{id:req.params.id},include:{phase:{include:{projet:true}}}});
  if(!doc || !await assertProjectAccess(doc.phase.projetId,req.user!)) return res.status(404).json({message:'Livrable introuvable.'});
  const full=path.join(uploadDir,doc.cheminFichier);
  if(!fs.existsSync(full)) return res.status(404).json({message:'Fichier absent du stockage.'});
  res.download(full,doc.name);
});
router.get('/projets/:id/rapport', async(req,res)=> {
  if(!['ADMIN','CHEF_PROJET'].includes(req.user!.role)) return res.status(403).json({message:'Accès réservé au chef de projet.'});
  if(!await assertProjectAccess(req.params.id,req.user!)) return res.status(403).json({message:'Accès refusé.'});
  const p=await prisma.projet.findUnique({where:{id:req.params.id},include:{responsable:true,phases:{include:{taches:{include:{assigneA:true}},livrables:true},orderBy:{ordre:'asc'}}}});
  if(!p) return res.status(404).json({message:'Projet introuvable.'});
  const doc = new PDFDocument({ size: 'A4', margin: 48, bufferPages: true });
  res.setHeader('Content-Type','application/pdf');
  res.setHeader('Content-Disposition','attachment; filename="rapport-processlab.pdf"');
  doc.pipe(res);
  doc.fontSize(20).fillColor('#176b52').text('Rapport ProcessLab');
  doc.moveDown(0.5).fontSize(15).fillColor('#19342d').text(p.name);
  doc.moveDown(0.5).fontSize(10).fillColor('#526d61').text(p.description || 'Aucune description.');
  doc.text(`Responsable : ${p.responsable.name}`);
  for (const ph of p.phases) {
    doc.moveDown().fontSize(14).fillColor('#176b52').text(`${ph.name} — ${ph.etat}`);
    doc.fontSize(9).fillColor('#526d61').text(`Livrables : ${ph.livrables.length}`);
    doc.moveDown(0.4);
    for (const t of ph.taches) {
      if (doc.y > 730) doc.addPage();
      doc.fontSize(9).fillColor('#19342d').text(`• ${t.name} | ${t.etat} | ${t.charge} j | ${t.assigneA?.name || 'Non affectée'}`);
    }
  }
  doc.end();
});
router.get('/taches', async(req,res)=> {
  const where:any={phase:{projet:{processusId:req.user!.processusId}}};
  if(req.query.etat) where.etat=req.query.etat;
  if(req.query.priorite) where.priorite=req.query.priorite;
  if(req.query.projetId) where.phase.projetId=String(req.query.projetId);
  if(req.query.sprintId) where.sprintId=String(req.query.sprintId);
  if(req.query.assigneAId) where.assigneAId=req.query.assigneAId;
  if(req.user!.role==='MEMBRE') where.assigneAId=req.user!.memberId;
  const tasks=await prisma.tache.findMany({where,include:{phase:{include:{projet:true}},assigneA:true,sprint:true},orderBy:{updatedAt:'desc'}});
  res.json(tasks);
});
router.get('/membres', async(req,res)=> {
  const list=await prisma.membre.findMany({where:{processusId:req.user!.processusId},orderBy:{name:'asc'}});
  res.json(list.map(safeUser));
});
