import { PhaseType, TaskState, PhaseState } from '@prisma/client';
import { prisma } from './prisma';

export class RuleError extends Error {
  constructor(public status: number, public code: string, public details: string[]) { super(details.join(' ')); }
}
export async function validatePhaseCompletion(phaseId: string) {
  const phase = await prisma.phase.findUnique({ where: { id: phaseId }, include: { taches: true, livrables: true, projet: { include: { phases: true } } } });
  if (!phase) throw new RuleError(404, 'PHASE_NOT_FOUND', ['Phase introuvable.']);
  const errors: string[] = [];
  if (phase.taches.some(t => t.etat !== TaskState.TERMINE)) errors.push('RG05 : toutes les tâches de la phase doivent être terminées.');
  if (phase.livrables.length === 0) errors.push('RG06 : la phase doit contenir au moins un livrable.');
  if (phase.type === PhaseType.REALISATION) {
    const conception = phase.projet.phases.find(p => p.type === PhaseType.CONCEPTION);
    if (!conception || conception.etat !== PhaseState.TERMINE) errors.push('RG04 : la conception doit être terminée avant la réalisation.');
  }
  if (errors.length) throw new RuleError(422, 'PHASE_VALIDATION_REJECTED', errors);
  return phase;
}
export async function validateTaskStart(taskId: string) {
  const task = await prisma.tache.findUnique({ where: { id: taskId }, include: { dependDe: { include: { dependDe: true } } } });
  if (!task) throw new RuleError(404, 'TASK_NOT_FOUND', ['Tâche introuvable.']);
  const blockers = task.dependDe.filter(d => d.dependDe.etat !== TaskState.TERMINE).map(d => d.dependDe.name);
  if (blockers.length) throw new RuleError(409, 'TASK_BLOCKED', [`RG09 : dépendances non terminées : ${blockers.join(', ')}.`]);
  return task;
}
export function assertNoCycle(taskId: string, dependencyId: string) {
  if (taskId === dependencyId) throw new RuleError(400, 'SELF_DEPENDENCY', ['RG08 : une tâche ne peut pas dépendre d’elle-même.']);
}
