import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import swaggerUi from 'swagger-ui-express';
import { router } from './routes';
import { prisma } from './prisma';

const app=express();
app.use(helmet({crossOriginResourcePolicy:{policy:'cross-origin'}}));
app.use(cors({origin:(process.env.FRONTEND_URL||'http://localhost:5173').split(','),credentials:false}));
app.use(express.json({limit:'1mb'}));
app.use(rateLimit({windowMs:15*60*1000,limit:300,standardHeaders:true,legacyHeaders:false}));
app.get('/health',async(_req,res)=>{await prisma.$queryRaw`SELECT 1`;res.json({status:'ok'});});
const openapi={openapi:'3.0.3',info:{title:'ProcessLab API',version:'1.0.0'},servers:[{url:'/api/v1'}],paths:{
'/auth/login':{post:{summary:'Connexion',responses:{'200':{description:'JWT'},'401':{description:'Identifiants invalides'}}}},
'/projets':{get:{summary:'Lister les projets'},post:{summary:'Créer un projet'}},
'/projets/{id}/dashboard':{get:{summary:'Tableau de bord projet'}},
'/projets/{id}/phases/{pid}/validation':{post:{summary:'Valider une phase (RG04-RG06)'}},
'/phases/{id}/taches':{post:{summary:'Créer une tâche'}},
'/taches/{id}':{patch:{summary:'Modifier une tâche et son état'}},
'/phases/{id}/livrables':{post:{summary:'Déposer un livrable'}}
}};
app.use('/api/docs',swaggerUi.serve,swaggerUi.setup(openapi));
app.use('/api/v1',router);
app.use((err:any,_req:express.Request,res:express.Response,_next:express.NextFunction)=>{
  if(err instanceof SyntaxError) return res.status(400).json({code:'BAD_JSON',message:'Corps JSON invalide.'});
  if(err?.name==='ZodError') return res.status(400).json({code:'VALIDATION_ERROR',message:'Données invalides.',details:err.issues});
  if(err instanceof Error && 'status' in err) return res.status((err as any).status).json({code:(err as any).code||'BUSINESS_RULE',message:err.message,details:(err as any).details||[]});
  if(err?.code==='P2002') return res.status(409).json({code:'DUPLICATE',message:'Une valeur unique existe déjà.'});
  console.error(err);
  res.status(500).json({code:'INTERNAL_ERROR',message:'Une erreur interne est survenue.'});
});
const port=Number(process.env.PORT||3000);
app.listen(port,()=>console.log(`ProcessLab API listening on ${port}`));
