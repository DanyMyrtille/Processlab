import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { prisma } from './prisma';

export type AuthUser = { memberId: string; email: string; role: string; processusId: string };
declare global { namespace Express { interface Request { user?: AuthUser } } }

export function authenticate(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) return res.status(401).json({ code: 'UNAUTHORIZED', message: 'Authentification requise.' });
  try {
    req.user = jwt.verify(header.slice(7), process.env.JWT_SECRET!) as AuthUser;
    next();
  } catch { return res.status(401).json({ code: 'INVALID_TOKEN', message: 'Session invalide ou expirée.' }); }
}
export const allow = (...roles: string[]) => (req: Request, res: Response, next: NextFunction) => {
  if (!req.user || !roles.includes(req.user.role)) return res.status(403).json({ code: 'FORBIDDEN', message: 'Action non autorisée.' });
  next();
};
export async function assertProjectAccess(projectId: string, user: AuthUser) {
  if (user.role === 'ADMIN') return true;
  const project = await prisma.projet.findFirst({ where: { id: projectId, processusId: user.processusId }, include: { responsable: true } });
  if (!project) return false;
  if (user.role === 'COMMANDITAIRE') return true;
  if (project.responsableId === user.memberId) return true;
  const membership = await prisma.tache.findFirst({ where: { phase: { projetId: projectId }, assigneAId: user.memberId } });
  return !!membership;
}
