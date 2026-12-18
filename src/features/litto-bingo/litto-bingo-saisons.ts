// src/features/litto-bingo/litto-bingo-saisons.ts

export type Saison = 'printemps' | 'ete' | 'automne' | 'hiver';

export interface JourMois {
  mois: number; // 1 à 12
  jour: number;
}

/** Une période qui revient chaque année, bornes incluses, en UTC. */
export interface PeriodeAnnuelle {
  debut: JourMois;
  fin: JourMois;
}

/** Les dates des saisons : une seule définition, partagée avec les badges (hémisphère nord). */
export const PERIODES_SAISONS: Record<Saison, PeriodeAnnuelle> = {
  printemps: { debut: { mois: 3, jour: 20 }, fin: { mois: 6, jour: 20 } },
  ete: { debut: { mois: 6, jour: 21 }, fin: { mois: 9, jour: 22 } },
  automne: { debut: { mois: 9, jour: 23 }, fin: { mois: 12, jour: 20 } },
  hiver: { debut: { mois: 12, jour: 21 }, fin: { mois: 3, jour: 19 } },
};

/** Un jour de l'année sous forme de nombre comparable : 20 mars → 320. */
function cle({ mois, jour }: JourMois): number {
  return mois * 100 + jour;
}

function cleDe(date: Date): number {
  return cle({ mois: date.getUTCMonth() + 1, jour: date.getUTCDate() });
}

function chevaucheDeuxAnnees(periode: PeriodeAnnuelle): boolean {
  return cle(periode.debut) > cle(periode.fin);
}

/** Vrai si le jour de l'année de `date` est dans la période. Gère les périodes à cheval sur deux années. */
export function estDansPeriodeAnnuelle(date: Date, periode: PeriodeAnnuelle): boolean {
  const jour = cleDe(date);
  const debut = cle(periode.debut);
  const fin = cle(periode.fin);

  return chevaucheDeuxAnnees(periode) ? jour >= debut || jour <= fin : jour >= debut && jour <= fin;
}

/**
 * Année civile où l'occurrence de la période a commencé. Pour une période à cheval sur deux années
 * (l'hiver), les jours de janvier à mars appartiennent à l'occurrence commencée l'année précédente.
 */
export function anneeDeDebutDePeriode(date: Date, periode: PeriodeAnnuelle): number {
  const annee = date.getUTCFullYear();
  return chevaucheDeuxAnnees(periode) && cleDe(date) <= cle(periode.fin) ? annee - 1 : annee;
}

export function saisonDe(date: Date): Saison {
  if (estDansPeriodeAnnuelle(date, PERIODES_SAISONS.printemps)) return 'printemps';
  if (estDansPeriodeAnnuelle(date, PERIODES_SAISONS.ete)) return 'ete';
  if (estDansPeriodeAnnuelle(date, PERIODES_SAISONS.automne)) return 'automne';
  return 'hiver'; // le reste de l'année : de la fin décembre à la mi-mars
}