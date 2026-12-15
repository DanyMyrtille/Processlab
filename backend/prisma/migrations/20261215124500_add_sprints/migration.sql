CREATE TYPE "SprintState" AS ENUM ('PLANIFIE', 'EN_COURS', 'TERMINE');

ALTER TABLE "Projet" ALTER COLUMN "budget" SET DEFAULT 0;

CREATE TABLE "Sprint" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "goal" TEXT NOT NULL DEFAULT '',
    "startsAt" TIMESTAMP(3) NOT NULL,
    "endsAt" TIMESTAMP(3) NOT NULL,
    "etat" "SprintState" NOT NULL DEFAULT 'PLANIFIE',
    "projetId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Sprint_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "Tache" ADD COLUMN "sprintId" TEXT;

CREATE INDEX "Sprint_projetId_etat_idx" ON "Sprint"("projetId", "etat");
CREATE INDEX "Tache_sprintId_idx" ON "Tache"("sprintId");

ALTER TABLE "Sprint" ADD CONSTRAINT "Sprint_projetId_fkey" FOREIGN KEY ("projetId") REFERENCES "Projet"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Tache" ADD CONSTRAINT "Tache_sprintId_fkey" FOREIGN KEY ("sprintId") REFERENCES "Sprint"("id") ON DELETE SET NULL ON UPDATE CASCADE;
