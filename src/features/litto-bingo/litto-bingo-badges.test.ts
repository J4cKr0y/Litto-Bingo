import { describe, it, expect } from 'vitest';
import type { BingoArchive, LectureArchivee } from './litto-bingo-archive';
import {
  appliquerBadgesDebloques,
  calculerAvancementBadge,
  calculerBadgesDebloques,
  estBadgeExportable,
  familleBadge,
  marquerBadgeNotifie,
  type DefinitionBadge,
} from './litto-bingo-badges';


// helper
function creerArchive(surcharges: Partial<BingoArchive> = {}): BingoArchive {
  return {
    id: crypto.randomUUID(),
    statut: 'complete',
    taille: 5,
    genres: ['roman'],
    casesCompletees: 25,
    livresLus: ['Livre A'],
    pagesTotales: 300,
    dureeMs: 3 * 24 * 60 * 60 * 1000,
    casesRenouveleesUtilisees: 0,
    dateArchivage: '2026-02-01T00:00:00.000Z',
    ...surcharges,
  };
}

describe('calculerBadgesDebloques', () => {
  it('retourne une liste vide quand le catalogue de badges est vide', () => {
    const resultat = calculerBadgesDebloques({
      archives: [],
      catalogue: [],
      dateActivationBadges: new Date('2026-01-01T00:00:00Z'),
      progressionActuelle: { badgesDebloques: [] },
    });

    expect(resultat).toEqual([]);
  });
  
    it("retourne une liste vide quand aucune archive n'existe, même avec un badge réel dans le catalogue", () => {
    const resultat = calculerBadgesDebloques({
      archives: [],
      catalogue: [
        {
          id: 'bibliophile',
          type: 'quantitatif',
          champ: 'bingosCompletes',
          seuil: 1,
        },
      ],
      dateActivationBadges: new Date('2026-01-01T00:00:00Z'),
      progressionActuelle: { badgesDebloques: [] },
    });

    expect(resultat).toEqual([]);
  });
  
    it('débloque le badge quand le seuil de bingos complétés est atteint', () => {
    const resultat = calculerBadgesDebloques({
      archives: [creerArchive()],
      catalogue: [
        {
          id: 'bibliophile',
          type: 'quantitatif',
          champ: 'bingosCompletes',
          seuil: 1,
        },
      ],
      dateActivationBadges: new Date('2026-01-01T00:00:00Z'),
      progressionActuelle: { badgesDebloques: [] },
    });

    expect(resultat).toEqual([{ id: 'bibliophile', notifie: false }]);
  });
  
    it("ne compte pas un bingo abandonné dans la progression d'un badge", () => {
    const resultat = calculerBadgesDebloques({
      archives: [
        creerArchive(),
        creerArchive(),
        creerArchive({ statut: 'abandonne', dureeMs: null }),
      ],
      catalogue: [
        {
          id: 'marathonien',
          type: 'quantitatif',
          champ: 'bingosCompletes',
          seuil: 3,
        },
      ],
      dateActivationBadges: new Date('2026-01-01T00:00:00Z'),
      progressionActuelle: { badgesDebloques: [] },
    });

    expect(resultat).toEqual([]);
  });
  
    it("ne compte pas une archive créée avant la date d'activation des badges", () => {
    const resultat = calculerBadgesDebloques({
      archives: [creerArchive({ dateArchivage: '2025-12-31T23:59:59.000Z' })],
      catalogue: [
        {
          id: 'bibliophile',
          type: 'quantitatif',
          champ: 'bingosCompletes',
          seuil: 1,
        },
      ],
      dateActivationBadges: new Date('2026-01-01T00:00:00Z'),
      progressionActuelle: { badgesDebloques: [] },
    });

    expect(resultat).toEqual([]);
  });
  
    it("ne redébloque pas un badge déjà présent dans la progression actuelle", () => {
    const resultat = calculerBadgesDebloques({
      archives: [creerArchive()],
      catalogue: [
        {
          id: 'bibliophile',
          type: 'quantitatif',
          champ: 'bingosCompletes',
          seuil: 1,
        },
      ],
      dateActivationBadges: new Date('2026-01-01T00:00:00Z'),
      progressionActuelle: {
        badgesDebloques: [{ id: 'bibliophile', notifie: true }],
      },
    });

    expect(resultat).toEqual([]);
  });
  
    it("débloque un badge de livres distincts à partir de l'union des livres lus sur plusieurs archives", () => {
    const resultat = calculerBadgesDebloques({
      archives: [
        creerArchive({ livresLus: ['Livre A', 'Livre B'] }),
        creerArchive({ livresLus: ['Livre B', 'Livre C'] }),
      ],
      catalogue: [
        {
          id: 'lecteur-curieux',
          type: 'quantitatif',
          champ: 'livresDistincts',
          seuil: 3,
        },
      ],
      dateActivationBadges: new Date('2026-01-01T00:00:00Z'),
      progressionActuelle: { badgesDebloques: [] },
    });

    expect(resultat).toEqual([{ id: 'lecteur-curieux', notifie: false }]);
  });
  
    it("débloque un badge de genres distincts à partir de l'union des genres sur plusieurs archives", () => {
    const resultat = calculerBadgesDebloques({
      archives: [
        creerArchive({ genres: ['roman', 'policier'] }),
        creerArchive({ genres: ['policier', 'manga'] }),
      ],
      catalogue: [
        {
          id: 'explorateur',
          type: 'quantitatif',
          champ: 'genresDistincts',
          seuil: 3,
        },
      ],
      dateActivationBadges: new Date('2026-01-01T00:00:00Z'),
      progressionActuelle: { badgesDebloques: [] },
    });

    expect(resultat).toEqual([{ id: 'explorateur', notifie: false }]);
  });
  
    it("débloque un badge exploit quand une archive complétée est plus rapide que la durée maximale", () => {
    const CINQ_JOURS_MS = 5 * 24 * 60 * 60 * 1000;
    const SEPT_JOURS_MS = 7 * 24 * 60 * 60 * 1000;

    const resultat = calculerBadgesDebloques({
      archives: [creerArchive({ dureeMs: CINQ_JOURS_MS })],
      catalogue: [
        {
          id: 'eclair',
          type: 'exploit',
          critere: 'dureeMaxMs',
          seuil: SEPT_JOURS_MS,
        },
      ],
      dateActivationBadges: new Date('2026-01-01T00:00:00Z'),
      progressionActuelle: { badgesDebloques: [] },
    });

    expect(resultat).toEqual([{ id: 'eclair', notifie: false }]);
  });
  
    it("ne débloque pas un badge exploit quand l'archive est plus lente que la durée maximale", () => {
    const SEPT_JOURS_MS = 7 * 24 * 60 * 60 * 1000;
    const HUIT_JOURS_MS = 8 * 24 * 60 * 60 * 1000;

    const resultat = calculerBadgesDebloques({
      archives: [creerArchive({ dureeMs: HUIT_JOURS_MS })],
      catalogue: [
        {
          id: 'eclair',
          type: 'exploit',
          critere: 'dureeMaxMs',
          seuil: SEPT_JOURS_MS,
        },
      ],
      dateActivationBadges: new Date('2026-01-01T00:00:00Z'),
      progressionActuelle: { badgesDebloques: [] },
    });

    expect(resultat).toEqual([]);
  });
  
    it("débloque un badge exploit quand une archive complétée n'a utilisé aucun renouvellement de consigne", () => {
    const resultat = calculerBadgesDebloques({
      archives: [creerArchive({ casesRenouveleesUtilisees: 0 })],
      catalogue: [
        {
          id: 'sans-filet',
          type: 'exploit',
          critere: 'casesRenouveleesMax',
          seuil: 0,
        },
      ],
      dateActivationBadges: new Date('2026-01-01T00:00:00Z'),
      progressionActuelle: { badgesDebloques: [] },
    });

    expect(resultat).toEqual([{ id: 'sans-filet', notifie: false }]);
  });
    it("ne débloque pas le badge « sans filet » quand l'archive a utilisé des renouvellements", () => {
    const resultat = calculerBadgesDebloques({
      archives: [creerArchive({ casesRenouveleesUtilisees: 2 })],
      catalogue: [
        {
          id: 'sans-filet',
          type: 'exploit',
          critere: 'casesRenouveleesMax',
          seuil: 0,
        },
      ],
      dateActivationBadges: new Date('2026-01-01T00:00:00Z'),
      progressionActuelle: { badgesDebloques: [] },
    });

    expect(resultat).toEqual([]);
  });
    it('compte plusieurs bingos complétés pour atteindre un seuil supérieur à 1', () => {
    const resultat = calculerBadgesDebloques({
      archives: [creerArchive(), creerArchive(), creerArchive()],
      catalogue: [
        { id: 'trio', type: 'quantitatif', champ: 'bingosCompletes', seuil: 3 },
      ],
      dateActivationBadges: new Date('2026-01-01T00:00:00Z'),
      progressionActuelle: { badgesDebloques: [] },
    });

    expect(resultat).toEqual([{ id: 'trio', notifie: false }]);
  });

  it('débloque simultanément un badge quantitatif et un badge exploit', () => {
    const resultat = calculerBadgesDebloques({
      archives: [creerArchive({ casesRenouveleesUtilisees: 0 })],
      catalogue: [
        { id: 'bibliophile', type: 'quantitatif', champ: 'bingosCompletes', seuil: 1 },
        { id: 'sans-filet', type: 'exploit', critere: 'casesRenouveleesMax', seuil: 0 },
      ],
      dateActivationBadges: new Date('2026-01-01T00:00:00Z'),
      progressionActuelle: { badgesDebloques: [] },
    });

    expect(resultat).toEqual([
      { id: 'bibliophile', notifie: false },
      { id: 'sans-filet', notifie: false },
    ]);
  });

  it("compte une archive archivée exactement à l'instant d'activation des badges", () => {
    const resultat = calculerBadgesDebloques({
      archives: [creerArchive({ dateArchivage: '2026-01-01T00:00:00.000Z' })],
      catalogue: [
        { id: 'bibliophile', type: 'quantitatif', champ: 'bingosCompletes', seuil: 1 },
      ],
      dateActivationBadges: new Date('2026-01-01T00:00:00Z'),
      progressionActuelle: { badgesDebloques: [] },
    });

    expect(resultat).toEqual([{ id: 'bibliophile', notifie: false }]);
  });

  it("ignore une archive ancienne sans date d'archivage (créée avant l'activation des badges)", () => {
    const archiveAncienne = creerArchive({
      dateArchivage: undefined as unknown as string,
    });

    const resultat = calculerBadgesDebloques({
      archives: [archiveAncienne],
      catalogue: [
        { id: 'bibliophile', type: 'quantitatif', champ: 'bingosCompletes', seuil: 1 },
      ],
      dateActivationBadges: new Date('2026-01-01T00:00:00Z'),
      progressionActuelle: { badgesDebloques: [] },
    });

    expect(resultat).toEqual([]);
  });
  
    it("débloque un badge exploit quand la durée est exactement égale au maximum", () => {
    const SEPT_JOURS_MS = 7 * 24 * 60 * 60 * 1000;

    const resultat = calculerBadgesDebloques({
      archives: [creerArchive({ dureeMs: SEPT_JOURS_MS })],
      catalogue: [
        { id: 'eclair', type: 'exploit', critere: 'dureeMaxMs', seuil: SEPT_JOURS_MS },
      ],
      dateActivationBadges: new Date('2026-01-01T00:00:00Z'),
      progressionActuelle: { badgesDebloques: [] },
    });

    expect(resultat).toEqual([{ id: 'eclair', notifie: false }]);
  });

  it("ne débloque pas un badge exploit de durée pour une archive complétée sans durée enregistrée", () => {
    const SEPT_JOURS_MS = 7 * 24 * 60 * 60 * 1000;

    const resultat = calculerBadgesDebloques({
      archives: [creerArchive({ dureeMs: null })],
      catalogue: [
        { id: 'eclair', type: 'exploit', critere: 'dureeMaxMs', seuil: SEPT_JOURS_MS },
      ],
      dateActivationBadges: new Date('2026-01-01T00:00:00Z'),
      progressionActuelle: { badgesDebloques: [] },
    });

    expect(resultat).toEqual([]);
  });

  it("débloque un badge exploit dès qu'une seule archive le satisfait, même si les autres non", () => {
    const TROIS_JOURS_MS = 3 * 24 * 60 * 60 * 1000;
    const SEPT_JOURS_MS = 7 * 24 * 60 * 60 * 1000;
    const DIX_JOURS_MS = 10 * 24 * 60 * 60 * 1000;

    const resultat = calculerBadgesDebloques({
      archives: [creerArchive({ dureeMs: DIX_JOURS_MS }), creerArchive({ dureeMs: TROIS_JOURS_MS })],
      catalogue: [
        { id: 'eclair', type: 'exploit', critere: 'dureeMaxMs', seuil: SEPT_JOURS_MS },
      ],
      dateActivationBadges: new Date('2026-01-01T00:00:00Z'),
      progressionActuelle: { badgesDebloques: [] },
    });

    expect(resultat).toEqual([{ id: 'eclair', notifie: false }]);
  });
    it("débloque un badge de pages lues quand la somme des pages sur plusieurs archives atteint le seuil", () => {
    const resultat = calculerBadgesDebloques({
      archives: [
        creerArchive({ pagesTotales: 300 }),
        creerArchive({ pagesTotales: 200 }),
      ],
      catalogue: [
        {
          id: 'montagne-de-pages',
          type: 'quantitatif',
          champ: 'pagesTotales',
          seuil: 500,
        },
      ],
      dateActivationBadges: new Date('2026-01-01T00:00:00Z'),
      progressionActuelle: { badgesDebloques: [] },
    });

    expect(resultat).toEqual([{ id: 'montagne-de-pages', notifie: false }]);
  });
    it("ne débloque pas un badge de pages lues quand la somme est juste sous le seuil", () => {
    const resultat = calculerBadgesDebloques({
      archives: [
        creerArchive({ pagesTotales: 300 }),
        creerArchive({ pagesTotales: 199 }),
      ],
      catalogue: [
        {
          id: 'montagne-de-pages',
          type: 'quantitatif',
          champ: 'pagesTotales',
          seuil: 500,
        },
      ],
      dateActivationBadges: new Date('2026-01-01T00:00:00Z'),
      progressionActuelle: { badgesDebloques: [] },
    });

    expect(resultat).toEqual([]);
  });
    it("débloque un badge de genre quand une archive contient au moins un des genres ciblés", () => {
    const resultat = calculerBadgesDebloques({
      archives: [creerArchive({ genres: ['policier', 'dark romance'] })],
      catalogue: [
        {
          id: 'reveil-litteraire',
          type: 'quantitatif',
          champ: 'bingosAvecGenre',
          genres: ['romance', 'dark romance'],
          seuil: 1,
        },
      ],
      dateActivationBadges: new Date('2026-01-01T00:00:00Z'),
      progressionActuelle: { badgesDebloques: [] },
    });

    expect(resultat).toEqual([{ id: 'reveil-litteraire', notifie: false }]);
  });
    it("ne débloque pas un badge de genre quand aucune archive ne contient les genres ciblés", () => {
    const resultat = calculerBadgesDebloques({
      archives: [creerArchive({ genres: ['policier', 'fantasy'] })],
      catalogue: [
        {
          id: 'reveil-litteraire',
          type: 'quantitatif',
          champ: 'bingosAvecGenre',
          genres: ['romance', 'dark romance'],
          seuil: 1,
        },
      ],
      dateActivationBadges: new Date('2026-01-01T00:00:00Z'),
      progressionActuelle: { badgesDebloques: [] },
    });

    expect(resultat).toEqual([]);
  });
    it("ne compte pas, pour un badge de saison, une archive datée hors de la fenêtre", () => {
    const resultat = calculerBadgesDebloques({
      archives: [creerArchive({ dateArchivage: '2027-07-01T12:00:00.000Z' })],
      catalogue: [
        {
          id: 'bourgeon',
          type: 'quantitatif',
          champ: 'bingosCompletes',
          seuil: 1,
          fenetre: {
            type: 'saison',
            debut: { mois: 3, jour: 20 },
            fin: { mois: 6, jour: 20 },
          },
        },
      ],
      dateActivationBadges: new Date('2026-01-01T00:00:00Z'),
      progressionActuelle: { badgesDebloques: [] },
    });

    expect(resultat).toEqual([]);
  });
    it("compte, pour un badge de saison, une archive datée à l'intérieur de la fenêtre", () => {
    const resultat = calculerBadgesDebloques({
      archives: [creerArchive({ dateArchivage: '2027-05-15T12:00:00.000Z' })],
      catalogue: [
        {
          id: 'bourgeon',
          type: 'quantitatif',
          champ: 'bingosCompletes',
          seuil: 1,
          fenetre: {
            type: 'saison',
            debut: { mois: 3, jour: 20 },
            fin: { mois: 6, jour: 20 },
          },
        },
      ],
      dateActivationBadges: new Date('2026-01-01T00:00:00Z'),
      progressionActuelle: { badgesDebloques: [] },
    });

    expect(resultat).toEqual([{ id: 'bourgeon', notifie: false }]);
  });
});

describe('marquerBadgeNotifie', () => {
  it('passe notifie à true pour le badge ciblé', () => {
    const progression = {
      badgesDebloques: [{ id: 'bibliophile', notifie: false }],
    };

    const resultat = marquerBadgeNotifie(progression, 'bibliophile');

    expect(resultat).toEqual({
      badgesDebloques: [{ id: 'bibliophile', notifie: true }],
    });
  });
    it("ne modifie rien quand l'id ciblé n'existe pas dans la progression", () => {
    const progression = {
      badgesDebloques: [{ id: 'bibliophile', notifie: false }],
    };

    expect(marquerBadgeNotifie(progression, 'inconnu')).toEqual(progression);
  });
    it('ne marque comme notifié que le badge ciblé, pas les autres', () => {
    const progression = {
      badgesDebloques: [
        { id: 'bibliophile', notifie: false },
        { id: 'eclair', notifie: false },
      ],
    };

    const resultat = marquerBadgeNotifie(progression, 'eclair');

    expect(resultat).toEqual({
      badgesDebloques: [
        { id: 'bibliophile', notifie: false },
        { id: 'eclair', notifie: true },
      ],
    });
  });
});

describe('estBadgeExportable', () => {
  it('retourne true pour un badge présent dans la progression', () => {
    const progression = {
      badgesDebloques: [{ id: 'eclair', notifie: true }],
    };

    expect(estBadgeExportable(progression, 'eclair')).toBe(true);
  });
    it("retourne false pour un badge absent de la progression (pas encore débloqué)", () => {
    const progression = {
      badgesDebloques: [{ id: 'eclair', notifie: true }],
    };

    expect(estBadgeExportable(progression, 'bibliophile')).toBe(false);
  });
    
    it("retourne true quand le badge figure parmi plusieurs badges débloqués", () => {
    const progression = {
      badgesDebloques: [
        { id: 'bibliophile', notifie: true },
        { id: 'eclair', notifie: false },
      ],
    };

    expect(estBadgeExportable(progression, 'eclair')).toBe(true);
  });
});

describe('fenêtre de saison : bornes du printemps (20 mars – 20 juin)', () => {
  function bourgeonDebloquePour(dateArchivage: string) {
    return calculerBadgesDebloques({
      archives: [creerArchive({ dateArchivage })],
      catalogue: [
        {
          id: 'bourgeon',
          type: 'quantitatif',
          champ: 'bingosCompletes',
          seuil: 1,
          fenetre: {
            type: 'saison',
            debut: { mois: 3, jour: 20 },
            fin: { mois: 6, jour: 20 },
          },
        },
      ],
      dateActivationBadges: new Date('2026-01-01T00:00:00Z'),
      progressionActuelle: { badgesDebloques: [] },
    });
  }

  it('compte une archive du premier jour de la saison, à 00h00 UTC (début inclus)', () => {
    expect(bourgeonDebloquePour('2027-03-20T00:00:00.000Z')).toEqual([
      { id: 'bourgeon', notifie: false },
    ]);
  });

  it("ne compte pas une archive de la veille du début, à 23h59 UTC", () => {
    expect(bourgeonDebloquePour('2027-03-19T23:59:59.000Z')).toEqual([]);
  });

  it('compte une archive du dernier jour de la saison, à 23h59 UTC (fin incluse)', () => {
    expect(bourgeonDebloquePour('2027-06-20T23:59:59.000Z')).toEqual([
      { id: 'bourgeon', notifie: false },
    ]);
  });

  it("ne compte pas une archive du lendemain de la fin, à 00h00 UTC", () => {
    expect(bourgeonDebloquePour('2027-06-21T00:00:00.000Z')).toEqual([]);
  });
});

describe('fenêtre de saison : hiver à cheval sur deux années (21 déc – 19 mars)', () => {
  function auCoinDuFeuDebloquePour(dateArchivage: string) {
    return calculerBadgesDebloques({
      archives: [creerArchive({ dateArchivage })],
      catalogue: [
        {
          id: 'au-coin-du-feu',
          type: 'quantitatif',
          champ: 'bingosCompletes',
          seuil: 1,
          fenetre: {
            type: 'saison',
            debut: { mois: 12, jour: 21 },
            fin: { mois: 3, jour: 19 },
          },
        },
      ],
      dateActivationBadges: new Date('2026-01-01T00:00:00Z'),
      progressionActuelle: { badgesDebloques: [] },
    });
  }

  it("compte une archive de fin décembre, dans la première partie de l'hiver", () => {
    expect(auCoinDuFeuDebloquePour('2027-12-25T12:00:00.000Z')).toEqual([
      { id: 'au-coin-du-feu', notifie: false },
    ]);
  });

    it("compte une archive de début janvier, dans la seconde partie de l'hiver", () => {
    expect(auCoinDuFeuDebloquePour('2028-01-05T12:00:00.000Z')).toEqual([
      { id: 'au-coin-du-feu', notifie: false },
    ]);
  });

  it("ne compte pas une archive du 20 décembre à 23h59 UTC, juste avant l'hiver", () => {
    expect(auCoinDuFeuDebloquePour('2027-12-20T23:59:59.000Z')).toEqual([]);
  });

  it("ne compte pas une archive du 20 mars à 00h00 UTC, juste après l'hiver", () => {
    expect(auCoinDuFeuDebloquePour('2028-03-20T00:00:00.000Z')).toEqual([]);
  });

  it("compte une archive du 21 décembre à 00h00 UTC (début inclus)", () => {
    expect(auCoinDuFeuDebloquePour('2027-12-21T00:00:00.000Z')).toEqual([
      { id: 'au-coin-du-feu', notifie: false },
    ]);
  });

  it("compte une archive du 19 mars à 23h59 UTC (fin incluse)", () => {
    expect(auCoinDuFeuDebloquePour('2028-03-19T23:59:59.000Z')).toEqual([
      { id: 'au-coin-du-feu', notifie: false },
    ]);
  });
});

describe('critères de comptage : cas négatif complémentaire', () => {
  it("ne débloque pas un badge de genres distincts quand le nombre de genres est sous le seuil", () => {
    const resultat = calculerBadgesDebloques({
      archives: [
        creerArchive({ genres: ['roman', 'policier'] }),
        creerArchive({ genres: ['policier'] }),
      ],
      catalogue: [
        {
          id: 'explorateur',
          type: 'quantitatif',
          champ: 'genresDistincts',
          seuil: 3,
        },
      ],
      dateActivationBadges: new Date('2026-01-01T00:00:00Z'),
      progressionActuelle: { badgesDebloques: [] },
    });

    expect(resultat).toEqual([]);
  });
});

describe("fenêtre de saison : fenêtre d'un seul jour (31 octobre)", () => {
  function jourUniqueDebloquePour(dateArchivage: string) {
    return calculerBadgesDebloques({
      archives: [creerArchive({ dateArchivage })],
      catalogue: [
        {
          id: 'jour-unique',
          type: 'quantitatif',
          champ: 'bingosCompletes',
          seuil: 1,
          fenetre: {
            type: 'saison',
            debut: { mois: 10, jour: 31 },
            fin: { mois: 10, jour: 31 },
          },
        },
      ],
      dateActivationBadges: new Date('2026-01-01T00:00:00Z'),
      progressionActuelle: { badgesDebloques: [] },
    });
  }

  it('compte une archive du jour exact', () => {
    expect(jourUniqueDebloquePour('2027-10-31T12:00:00.000Z')).toEqual([
      { id: 'jour-unique', notifie: false },
    ]);
  });

  it('ne compte pas une archive de la veille', () => {
    expect(jourUniqueDebloquePour('2027-10-30T23:59:59.000Z')).toEqual([]);
  });

  it("ne compte pas une archive d'un autre jour plus tard dans l'année", () => {
    expect(jourUniqueDebloquePour('2027-11-15T12:00:00.000Z')).toEqual([]);
  });
});

describe('occurrences de saison : Marathon estival (2 bingos pendant la même saison)', () => {
  function marathonDebloquePour(datesArchivage: string[]) {
    return calculerBadgesDebloques({
      archives: datesArchivage.map((dateArchivage) => creerArchive({ dateArchivage })),
      catalogue: [
        {
          id: 'marathon-estival',
          type: 'quantitatif',
          champ: 'bingosCompletes',
          seuil: 2,
          fenetre: {
            type: 'saison',
            debut: { mois: 6, jour: 21 },
            fin: { mois: 9, jour: 22 },
          },
        },
      ],
      dateActivationBadges: new Date('2026-01-01T00:00:00Z'),
      progressionActuelle: { badgesDebloques: [] },
    });
  }

  it('débloque le badge quand deux bingos sont complétés pendant le même été', () => {
    expect(
      marathonDebloquePour(['2027-07-10T12:00:00.000Z', '2027-08-20T12:00:00.000Z'])
    ).toEqual([{ id: 'marathon-estival', notifie: false }]);
  });

  it('ne cumule pas deux bingos complétés pendant deux étés différents', () => {
    expect(
      marathonDebloquePour(['2027-07-10T12:00:00.000Z', '2028-07-10T12:00:00.000Z'])
    ).toEqual([]);
  });
});

describe("occurrences de saison : l'hiver enjambe deux années civiles", () => {
  function marathonHivernalDebloquePour(datesArchivage: string[]) {
    return calculerBadgesDebloques({
      archives: datesArchivage.map((dateArchivage) => creerArchive({ dateArchivage })),
      catalogue: [
        {
          id: 'marathon-hivernal',
          type: 'quantitatif',
          champ: 'bingosCompletes',
          seuil: 2,
          fenetre: {
            type: 'saison',
            debut: { mois: 12, jour: 21 },
            fin: { mois: 3, jour: 19 },
          },
        },
      ],
      dateActivationBadges: new Date('2026-01-01T00:00:00Z'),
      progressionActuelle: { badgesDebloques: [] },
    });
  }

  it('cumule deux bingos du même hiver, répartis sur deux années civiles', () => {
    expect(
      marathonHivernalDebloquePour(['2027-12-25T12:00:00.000Z', '2028-01-10T12:00:00.000Z'])
    ).toEqual([{ id: 'marathon-hivernal', notifie: false }]);
  });

  it('ne cumule pas deux bingos de deux hivers différents, même dans la même année civile', () => {
    expect(
      marathonHivernalDebloquePour(['2028-01-10T12:00:00.000Z', '2028-12-25T12:00:00.000Z'])
    ).toEqual([]);
  });
    it("rattache le dernier jour de l'hiver (19 mars) à l'hiver commencé l'année précédente", () => {
    expect(
      marathonHivernalDebloquePour(['2027-12-25T12:00:00.000Z', '2028-03-19T12:00:00.000Z'])
    ).toEqual([{ id: 'marathon-hivernal', notifie: false }]);
  });
});

describe('occurrences de saison : Explorateur brumeux (3 genres distincts dans la même saison)', () => {
  function explorateurDebloquePour(archives: { dateArchivage: string; genres: string[] }[]) {
    return calculerBadgesDebloques({
      archives: archives.map((a) => creerArchive(a)),
      catalogue: [
        {
          id: 'explorateur-brumeux',
          type: 'quantitatif',
          champ: 'genresDistincts',
          seuil: 3,
          fenetre: {
            type: 'saison',
            debut: { mois: 9, jour: 23 },
            fin: { mois: 12, jour: 20 },
          },
        },
      ],
      dateActivationBadges: new Date('2026-01-01T00:00:00Z'),
      progressionActuelle: { badgesDebloques: [] },
    });
  }

  it('débloque le badge quand 3 genres différents sont lus pendant le même automne', () => {
    expect(
      explorateurDebloquePour([
        { dateArchivage: '2027-10-05T12:00:00.000Z', genres: ['roman'] },
        { dateArchivage: '2027-11-10T12:00:00.000Z', genres: ['policier'] },
        { dateArchivage: '2027-12-01T12:00:00.000Z', genres: ['fantasy'] },
      ])
    ).toEqual([{ id: 'explorateur-brumeux', notifie: false }]);
  });

  it('ne débloque pas le badge quand les 3 genres sont répartis sur deux automnes différents', () => {
    expect(
      explorateurDebloquePour([
        { dateArchivage: '2027-10-05T12:00:00.000Z', genres: ['roman', 'policier'] },
        { dateArchivage: '2028-10-05T12:00:00.000Z', genres: ['fantasy'] },
      ])
    ).toEqual([]);
  });
});

describe("exploit dans une fenêtre : Flocon d'or (sans renouvellement pendant l'hiver)", () => {
  function floconDOrDebloquePour(dateArchivage: string, casesRenouveleesUtilisees: number) {
    return calculerBadgesDebloques({
      archives: [creerArchive({ dateArchivage, casesRenouveleesUtilisees })],
      catalogue: [
        {
          id: 'flocon-d-or',
          type: 'exploit',
          critere: 'casesRenouveleesMax',
          seuil: 0,
          fenetre: {
            type: 'saison',
            debut: { mois: 12, jour: 21 },
            fin: { mois: 3, jour: 19 },
          },
        },
      ],
      dateActivationBadges: new Date('2026-01-01T00:00:00Z'),
      progressionActuelle: { badgesDebloques: [] },
    });
  }

  it('débloque le badge quand le bingo est complété sans renouvellement pendant la saison', () => {
    expect(floconDOrDebloquePour('2028-01-10T12:00:00.000Z', 0)).toEqual([
      { id: 'flocon-d-or', notifie: false },
    ]);
  });

  it("ne débloque pas le badge quand le bingo, sans renouvellement, est complété hors de la saison", () => {
    expect(floconDOrDebloquePour('2028-07-10T12:00:00.000Z', 0)).toEqual([]);
  });
});

describe('fenêtre année civile : Pionnier 2027', () => {
  function pionnier2027DebloquePour(dateArchivage: string) {
    return calculerBadgesDebloques({
      archives: [creerArchive({ dateArchivage })],
      catalogue: [
        {
          id: 'pionnier-2027',
          type: 'quantitatif',
          champ: 'bingosCompletes',
          seuil: 1,
          fenetre: { type: 'anneeCivile', annee: 2027 },
        },
      ],
      dateActivationBadges: new Date('2026-01-01T00:00:00Z'),
      progressionActuelle: { badgesDebloques: [] },
    });
  }

  it("débloque le badge pour un bingo complété le 1er janvier à 00h00 UTC de l'année (début inclus)", () => {
    expect(pionnier2027DebloquePour('2027-01-01T00:00:00.000Z')).toEqual([
      { id: 'pionnier-2027', notifie: false },
    ]);
  });

  it("ne débloque pas le badge pour un bingo du 31 décembre de l'année précédente, à 23h59 UTC", () => {
    expect(pionnier2027DebloquePour('2026-12-31T23:59:59.000Z')).toEqual([]);
  });

  it("ne débloque pas le badge pour un bingo du 1er janvier de l'année suivante", () => {
    expect(pionnier2027DebloquePour('2028-01-01T00:00:00.000Z')).toEqual([]);
  });
});

describe('Pionnier annuel et déblocages simultanés', () => {
  const SEPT_JOURS_MS = 7 * 24 * 60 * 60 * 1000;
  const TROIS_JOURS_MS = 3 * 24 * 60 * 60 * 1000;

  it("ne retourne que Pionnier 2028 quand Pionnier 2027 est déjà acquis et qu'un bingo est complété en 2028", () => {
    const resultat = calculerBadgesDebloques({
      archives: [
        creerArchive({ dateArchivage: '2027-06-10T12:00:00.000Z' }),
        creerArchive({ dateArchivage: '2028-02-10T12:00:00.000Z' }),
      ],
      catalogue: [
        { id: 'pionnier-2027', type: 'quantitatif', champ: 'bingosCompletes', seuil: 1, fenetre: { type: 'anneeCivile', annee: 2027 } },
        { id: 'pionnier-2028', type: 'quantitatif', champ: 'bingosCompletes', seuil: 1, fenetre: { type: 'anneeCivile', annee: 2028 } },
      ],
      dateActivationBadges: new Date('2026-01-01T00:00:00Z'),
      progressionActuelle: { badgesDebloques: [{ id: 'pionnier-2027', notifie: true }] },
    });

    expect(resultat).toEqual([{ id: 'pionnier-2028', notifie: false }]);
  });

  it("débloque en une fois six badges de familles différentes, dans l'ordre du catalogue", () => {
    const resultat = calculerBadgesDebloques({
      archives: [
        creerArchive({
          dateArchivage: '2027-01-10T12:00:00.000Z',
          genres: ['romance'],
          dureeMs: TROIS_JOURS_MS,
          casesRenouveleesUtilisees: 0,
        }),
      ],
      catalogue: [
        { id: 'premier-pas', type: 'quantitatif', champ: 'bingosCompletes', seuil: 1 },
        { id: 'bibliophile', type: 'quantitatif', champ: 'bingosCompletes', seuil: 10 },
        { id: 'au-coin-du-feu', type: 'quantitatif', champ: 'bingosCompletes', seuil: 1, fenetre: { type: 'saison', debut: { mois: 12, jour: 21 }, fin: { mois: 3, jour: 19 } } },
        { id: 'pionnier-2027', type: 'quantitatif', champ: 'bingosCompletes', seuil: 1, fenetre: { type: 'anneeCivile', annee: 2027 } },
        { id: 'eclair', type: 'exploit', critere: 'dureeMaxMs', seuil: SEPT_JOURS_MS },
        { id: 'sans-filet', type: 'exploit', critere: 'casesRenouveleesMax', seuil: 0 },
        { id: 'romantique', type: 'quantitatif', champ: 'bingosAvecGenre', genres: ['romance'], seuil: 1 },
      ],
      dateActivationBadges: new Date('2026-01-01T00:00:00Z'),
      progressionActuelle: { badgesDebloques: [] },
    });

    expect(resultat.map((b) => b.id)).toEqual([
      'premier-pas',
      'au-coin-du-feu',
      'pionnier-2027',
      'eclair',
      'sans-filet',
      'romantique',
    ]);
  });

  it('ne retourne que les nouveaux badges quand certains sont déjà acquis', () => {
    const resultat = calculerBadgesDebloques({
      archives: [creerArchive({ dateArchivage: '2027-01-10T12:00:00.000Z' })],
      catalogue: [
        { id: 'premier-pas', type: 'quantitatif', champ: 'bingosCompletes', seuil: 1 },
        { id: 'au-coin-du-feu', type: 'quantitatif', champ: 'bingosCompletes', seuil: 1, fenetre: { type: 'saison', debut: { mois: 12, jour: 21 }, fin: { mois: 3, jour: 19 } } },
      ],
      dateActivationBadges: new Date('2026-01-01T00:00:00Z'),
      progressionActuelle: { badgesDebloques: [{ id: 'premier-pas', notifie: true }] },
    });

    expect(resultat).toEqual([{ id: 'au-coin-du-feu', notifie: false }]);
  });
});

describe('appliquerBadgesDebloques', () => {
  it('ajoute tous les nouveaux badges à la progression et conserve ceux déjà acquis', () => {
    const progression = {
      badgesDebloques: [{ id: 'premier-pas', notifie: true }],
    };
    const nouveaux = [
      { id: 'eclair', notifie: false },
      { id: 'sans-filet', notifie: false },
    ];

    const resultat = appliquerBadgesDebloques(progression, nouveaux);

    expect(resultat).toEqual({
      badgesDebloques: [
        { id: 'premier-pas', notifie: true },
        { id: 'eclair', notifie: false },
        { id: 'sans-filet', notifie: false },
      ],
    });
  });
    it("ne crée aucun doublon quand le même lot de badges est appliqué deux fois", () => {
    const nouveaux = [
      { id: 'eclair', notifie: false },
      { id: 'sans-filet', notifie: false },
    ];

    const apresPremierAppel = appliquerBadgesDebloques({ badgesDebloques: [] }, nouveaux);
    const apresSecondAppel = appliquerBadgesDebloques(apresPremierAppel, nouveaux);

    expect(apresSecondAppel.badgesDebloques).toHaveLength(2);
    expect(apresSecondAppel).toEqual(apresPremierAppel);
  });
});
describe('familleBadge', () => {
  it('classe un badge sans fenêtre parmi les badges permanents', () => {
    expect(
      familleBadge({ id: 'premier-pas', type: 'quantitatif', champ: 'bingosCompletes', seuil: 1 })
    ).toBe('permanent');
  });
    it('classe un badge à fenêtre de saison parmi les badges de saison', () => {
    expect(
      familleBadge({
        id: 'bourgeon',
        type: 'quantitatif',
        champ: 'bingosCompletes',
        seuil: 1,
        fenetre: { type: 'saison', debut: { mois: 3, jour: 20 }, fin: { mois: 6, jour: 20 } },
      })
    ).toBe('saisonnier');
  });

  it("classe un badge à fenêtre d'année civile parmi les Pionnier", () => {
    expect(
      familleBadge({
        id: 'pionnier-2027',
        type: 'quantitatif',
        champ: 'bingosCompletes',
        seuil: 1,
        fenetre: { type: 'anneeCivile', annee: 2027 },
      })
    ).toBe('pionnier');
  });

  it("classe un exploit à fenêtre de saison parmi les badges de saison, pas parmi les permanents", () => {
    expect(
      familleBadge({
        id: 'flocon-d-or',
        type: 'exploit',
        critere: 'casesRenouveleesMax',
        seuil: 0,
        fenetre: { type: 'saison', debut: { mois: 12, jour: 21 }, fin: { mois: 3, jour: 19 } },
      })
    ).toBe('saisonnier');
  });

  it('classe un exploit sans fenêtre parmi les badges permanents', () => {
    expect(
      familleBadge({ id: 'eclair', type: 'exploit', critere: 'dureeMaxMs', seuil: 604800000 })
    ).toBe('permanent');
  });
});

describe('calculerAvancementBadge', () => {
  const DATE_ACTIVATION = new Date('2026-01-01T00:00:00Z');
  const MAINTENANT = new Date('2027-05-15T12:00:00Z');
  const ETE = {
    type: 'saison',
    debut: { mois: 6, jour: 21 },
    fin: { mois: 9, jour: 22 },
  } as const;
  const HIVER = {
    type: 'saison',
    debut: { mois: 12, jour: 21 },
    fin: { mois: 3, jour: 19 },
  } as const;

  it('ne calcule aucun avancement pour un exploit, qui se réussit ou non sans compteur', () => {
    expect(
      calculerAvancementBadge({
        badge: { id: 'eclair', type: 'exploit', critere: 'dureeMaxMs', seuil: 604800000 },
        archives: [creerArchive()],
        dateActivationBadges: DATE_ACTIVATION,
        maintenant: MAINTENANT,
      })
    ).toBeNull();
  });
  it('affiche 0 sur le seuil pour un badge quantitatif sans aucune archive', () => {
    expect(
      calculerAvancementBadge({
        badge: { id: 'bibliophile', type: 'quantitatif', champ: 'bingosCompletes', seuil: 10 },
        archives: [],
        dateActivationBadges: DATE_ACTIVATION,
        maintenant: MAINTENANT,
      })
    ).toEqual({ valeur: 0, seuil: 10 });
  });
  it('compte les bingos complétés pour un badge quantitatif', () => {
    expect(
      calculerAvancementBadge({
        badge: { id: 'bibliophile', type: 'quantitatif', champ: 'bingosCompletes', seuil: 10 },
        archives: [creerArchive(), creerArchive(), creerArchive()],
        dateActivationBadges: DATE_ACTIVATION,
        maintenant: MAINTENANT,
      })
    ).toEqual({ valeur: 3, seuil: 10 });
  });
  it("ne compte pas un bingo abandonné dans l'avancement", () => {
    expect(
      calculerAvancementBadge({
        badge: { id: 'bibliophile', type: 'quantitatif', champ: 'bingosCompletes', seuil: 10 },
        archives: [creerArchive(), creerArchive({ statut: 'abandonne', dureeMs: null })],
        dateActivationBadges: DATE_ACTIVATION,
        maintenant: MAINTENANT,
      })
    ).toEqual({ valeur: 1, seuil: 10 });
  });
  it("ne compte pas un bingo archivé avant l'activation des badges", () => {
    expect(
      calculerAvancementBadge({
        badge: { id: 'bibliophile', type: 'quantitatif', champ: 'bingosCompletes', seuil: 10 },
        archives: [creerArchive(), creerArchive({ dateArchivage: '2025-12-31T23:59:59.000Z' })],
        dateActivationBadges: DATE_ACTIVATION,
        maintenant: MAINTENANT,
      })
    ).toEqual({ valeur: 1, seuil: 10 });
  });
  it('compte les livres distincts, sans doublon entre archives', () => {
    expect(
      calculerAvancementBadge({
        badge: { id: 'lecteur-curieux', type: 'quantitatif', champ: 'livresDistincts', seuil: 10 },
        archives: [
          creerArchive({ livresLus: ['Livre A', 'Livre B'] }),
          creerArchive({ livresLus: ['Livre B', 'Livre C'] }),
        ],
        dateActivationBadges: DATE_ACTIVATION,
        maintenant: MAINTENANT,
      })
    ).toEqual({ valeur: 3, seuil: 10 });
  });

  it('compte les genres distincts, sans doublon entre archives', () => {
    expect(
      calculerAvancementBadge({
        badge: { id: 'explorateur', type: 'quantitatif', champ: 'genresDistincts', seuil: 5 },
        archives: [
          creerArchive({ genres: ['roman', 'policier'] }),
          creerArchive({ genres: ['policier', 'manga'] }),
        ],
        dateActivationBadges: DATE_ACTIVATION,
        maintenant: MAINTENANT,
      })
    ).toEqual({ valeur: 3, seuil: 5 });
  });

  it('compte les bingos qui contiennent au moins un des genres ciblés', () => {
    expect(
      calculerAvancementBadge({
        badge: {
          id: 'reveil-litteraire',
          type: 'quantitatif',
          champ: 'bingosAvecGenre',
          genres: ['romance', 'dark-romance'],
          seuil: 1,
        },
        archives: [
          creerArchive({ genres: ['policier', 'dark-romance'] }),
          creerArchive({ genres: ['policier'] }),
        ],
        dateActivationBadges: DATE_ACTIVATION,
        maintenant: MAINTENANT,
      })
    ).toEqual({ valeur: 1, seuil: 1 });
  });

  it('additionne les pages lues', () => {
    expect(
      calculerAvancementBadge({
        badge: { id: 'montagne-de-pages', type: 'quantitatif', champ: 'pagesTotales', seuil: 5000 },
        archives: [creerArchive({ pagesTotales: 300 }), creerArchive({ pagesTotales: 200 })],
        dateActivationBadges: DATE_ACTIVATION,
        maintenant: MAINTENANT,
      })
    ).toEqual({ valeur: 500, seuil: 5000 });
  });

  it("ne compte, pour un badge de saison, que les archives datées dans la saison", () => {
    expect(
      calculerAvancementBadge({
        badge: {
          id: 'marathon-estival',
          type: 'quantitatif',
          champ: 'bingosCompletes',
          seuil: 2,
          fenetre: ETE,
        },
        archives: [
          creerArchive({ dateArchivage: '2027-07-10T12:00:00.000Z' }),
          creerArchive({ dateArchivage: '2027-04-10T12:00:00.000Z' }),
        ],
        dateActivationBadges: DATE_ACTIVATION,
        maintenant: new Date('2027-07-20T12:00:00Z'),
      })
    ).toEqual({ valeur: 1, seuil: 2 });
  });
  it("affiche 0 pour un badge de saison quand la saison n'est pas en cours", () => {
    expect(
      calculerAvancementBadge({
        badge: {
          id: 'marathon-estival',
          type: 'quantitatif',
          champ: 'bingosCompletes',
          seuil: 2,
          fenetre: ETE,
        },
        archives: [
          creerArchive({ dateArchivage: '2027-07-10T12:00:00.000Z' }),
          creerArchive({ dateArchivage: '2027-08-20T12:00:00.000Z' }),
        ],
        dateActivationBadges: DATE_ACTIVATION,
        maintenant: new Date('2027-12-25T12:00:00Z'),
      })
    ).toEqual({ valeur: 0, seuil: 2 });
  });
  it("ne compte que l'occurrence en cours : deux étés différents ne s'additionnent pas", () => {
    expect(
      calculerAvancementBadge({
        badge: {
          id: 'marathon-estival',
          type: 'quantitatif',
          champ: 'bingosCompletes',
          seuil: 2,
          fenetre: ETE,
        },
        archives: [
          creerArchive({ dateArchivage: '2027-07-10T12:00:00.000Z' }),
          creerArchive({ dateArchivage: '2028-07-10T12:00:00.000Z' }),
        ],
        dateActivationBadges: DATE_ACTIVATION,
        maintenant: new Date('2028-07-20T12:00:00Z'),
      })
    ).toEqual({ valeur: 1, seuil: 2 });
  });
  it("traite l'hiver, à cheval sur deux années civiles, comme une seule occurrence", () => {
    expect(
      calculerAvancementBadge({
        badge: {
          id: 'marathon-hivernal',
          type: 'quantitatif',
          champ: 'bingosCompletes',
          seuil: 3,
          fenetre: HIVER,
        },
        archives: [
          creerArchive({ dateArchivage: '2026-12-25T12:00:00.000Z' }),
          creerArchive({ dateArchivage: '2027-12-25T12:00:00.000Z' }),
          creerArchive({ dateArchivage: '2028-01-10T12:00:00.000Z' }),
        ],
        dateActivationBadges: DATE_ACTIVATION,
        maintenant: new Date('2028-02-01T12:00:00Z'),
      })
    ).toEqual({ valeur: 2, seuil: 3 });
  });

  it("compte, pour un Pionnier, les bingos de l'année en cours seulement", () => {
    expect(
      calculerAvancementBadge({
        badge: {
          id: 'pionnier-2027',
          type: 'quantitatif',
          champ: 'bingosCompletes',
          seuil: 1,
          fenetre: { type: 'anneeCivile', annee: 2027 },
        },
        archives: [
          creerArchive({ dateArchivage: '2027-03-10T12:00:00.000Z' }),
          creerArchive({ dateArchivage: '2026-12-31T23:59:59.000Z' }),
        ],
        dateActivationBadges: DATE_ACTIVATION,
        maintenant: MAINTENANT,
      })
    ).toEqual({ valeur: 1, seuil: 1 });
  });

  it("affiche 0 pour le Pionnier d'une année passée, même si un bingo y a été complété", () => {
    expect(
      calculerAvancementBadge({
        badge: {
          id: 'pionnier-2027',
          type: 'quantitatif',
          champ: 'bingosCompletes',
          seuil: 1,
          fenetre: { type: 'anneeCivile', annee: 2027 },
        },
        archives: [creerArchive({ dateArchivage: '2027-06-10T12:00:00.000Z' })],
        dateActivationBadges: DATE_ACTIVATION,
        maintenant: new Date('2028-01-15T12:00:00Z'),
      })
    ).toEqual({ valeur: 0, seuil: 1 });
  });

  it("ne compte pas les bingos d'une autre année pour le Pionnier de l'année en cours", () => {
    expect(
      calculerAvancementBadge({
        badge: {
          id: 'pionnier-2028',
          type: 'quantitatif',
          champ: 'bingosCompletes',
          seuil: 1,
          fenetre: { type: 'anneeCivile', annee: 2028 },
        },
        archives: [
          creerArchive({ dateArchivage: '2027-06-10T12:00:00.000Z' }),
          creerArchive({ dateArchivage: '2028-02-10T12:00:00.000Z' }),
        ],
        dateActivationBadges: DATE_ACTIVATION,
        maintenant: new Date('2028-05-15T12:00:00Z'),
      })
    ).toEqual({ valeur: 1, seuil: 1 });
  });
});

describe('badges fondés sur les lectures datées', () => {
  const DATE_ACTIVATION = new Date('2026-01-01T00:00:00Z');

  const AVENT: DefinitionBadge = {
    id: 'calendrier-de-l-avent',
    type: 'quantitatif',
    champ: 'lectures',
    seuil: 24,
    fenetre: { type: 'saison', debut: { mois: 12, jour: 1 }, fin: { mois: 12, jour: 31 } },
  };

  function lecturesLe(date: string, nombre: number, genre = 'roman'): LectureArchivee[] {
    return Array.from({ length: nombre }, (_, i) => ({ livre: `Livre ${i}`, date, genre }));
  }

  it('débloque le badge quand 24 lectures sont datées dans la fenêtre', () => {
    const resultat = calculerBadgesDebloques({
      archives: [
        creerArchive({
          dateArchivage: '2027-12-28T12:00:00.000Z',
          lectures: lecturesLe('2027-12-10T09:00:00.000Z', 24),
        }),
      ],
      catalogue: [AVENT],
      dateActivationBadges: DATE_ACTIVATION,
      progressionActuelle: { badgesDebloques: [] },
    });

    expect(resultat).toEqual([{ id: 'calendrier-de-l-avent', notifie: false }]);
  });
  function seuls(archives: BingoArchive[], badge: DefinitionBadge = AVENT) {
    return calculerBadgesDebloques({
      archives,
      catalogue: [badge],
      dateActivationBadges: DATE_ACTIVATION,
      progressionActuelle: { badgesDebloques: [] },
    });
  }

  const DEBLOQUE = [{ id: 'calendrier-de-l-avent', notifie: false }];

  // --- Verrous : ces sept tests doivent passer d'emblée ---

  it('ne débloque pas le badge avec 23 lectures', () => {
    expect(
      seuls([creerArchive({ dateArchivage: '2027-12-28T12:00:00.000Z', lectures: lecturesLe('2027-12-10T09:00:00.000Z', 23) })])
    ).toEqual([]);
  });

  it('ignore les lectures d\'un bingo abandonné', () => {
    expect(
      seuls([
        creerArchive({
          statut: 'abandonne',
          dureeMs: null,
          dateArchivage: '2027-12-28T12:00:00.000Z',
          lectures: lecturesLe('2027-12-10T09:00:00.000Z', 24),
        }),
      ])
    ).toEqual([]);
  });

  it("ignore une archive créée avant l'enrichissement, qui n'a aucune lecture", () => {
    expect(seuls([creerArchive({ dateArchivage: '2027-12-28T12:00:00.000Z' })])).toEqual([]);
  });

  it('compte chaque relecture, même avec le même titre', () => {
    const lectures = Array.from({ length: 24 }, () => ({
      livre: 'Dune',
      date: '2027-12-10T09:00:00.000Z',
      genre: 'roman',
    }));

    expect(seuls([creerArchive({ dateArchivage: '2027-12-28T12:00:00.000Z', lectures })])).toEqual(DEBLOQUE);
  });

  it('additionne les lectures de plusieurs bingos complétés du même décembre', () => {
    expect(
      seuls([
        creerArchive({ dateArchivage: '2027-12-05T12:00:00.000Z', lectures: lecturesLe('2027-12-03T09:00:00.000Z', 12) }),
        creerArchive({ dateArchivage: '2027-12-20T12:00:00.000Z', lectures: lecturesLe('2027-12-18T09:00:00.000Z', 12) }),
      ])
    ).toEqual(DEBLOQUE);
  });

  it('ne cumule pas les lectures de deux décembres différents', () => {
    expect(
      seuls([
        creerArchive({ dateArchivage: '2026-12-20T12:00:00.000Z', lectures: lecturesLe('2026-12-10T09:00:00.000Z', 12) }),
        creerArchive({ dateArchivage: '2027-12-20T12:00:00.000Z', lectures: lecturesLe('2027-12-10T09:00:00.000Z', 12) }),
      ])
    ).toEqual([]);
  });

  it("ignore un bingo archivé avant l'activation des badges", () => {
    expect(
      seuls([creerArchive({ dateArchivage: '2025-12-28T12:00:00.000Z', lectures: lecturesLe('2025-12-10T09:00:00.000Z', 24) })])
    ).toEqual([]);
  });

  // --- Les deux tests qui imposent la date de la lecture ---

  it("ne compte pas les lectures de novembre, même dans un bingo archivé en décembre", () => {
    expect(
      seuls([creerArchive({ dateArchivage: '2027-12-28T12:00:00.000Z', lectures: lecturesLe('2027-11-10T09:00:00.000Z', 24) })])
    ).toEqual([]);
  });

  it("compte les lectures de décembre, même dans un bingo archivé en janvier", () => {
    expect(
      seuls([creerArchive({ dateArchivage: '2028-01-03T12:00:00.000Z', lectures: lecturesLe('2027-12-10T09:00:00.000Z', 24) })])
    ).toEqual(DEBLOQUE);
  });
  // --- Verrous : les quatre limites de décembre, au premier et au dernier instant du mois ---

  it.each([
    ['2027-12-01T00:00:00.000Z', true],
    ['2027-11-30T23:59:59.000Z', false],
    ['2027-12-31T23:59:59.000Z', true],
    ['2028-01-01T00:00:00.000Z', false],
  ])('pour 24 lectures datées du %s, le badge de décembre est débloqué : %s', (date, attendu) => {
    const archive = creerArchive({
      dateArchivage: '2028-02-01T12:00:00.000Z',
      lectures: lecturesLe(date, 24),
    });

    expect(seuls([archive])).toEqual(attendu ? DEBLOQUE : []);
  });

  // --- Automne Frissonnant : une lecture d'horreur du 24 au 31 octobre ---

  const HALLOWEEN: DefinitionBadge = {
    id: 'automne-frissonnant',
    type: 'quantitatif',
    champ: 'lectures',
    genre: 'horreur',
    seuil: 1,
    fenetre: { type: 'saison', debut: { mois: 10, jour: 24 }, fin: { mois: 10, jour: 31 } },
  };
  const FRISSONNANT = [{ id: 'automne-frissonnant', notifie: false }];

  function archiveAvec(lectures: LectureArchivee[]) {
    return creerArchive({ dateArchivage: '2027-11-05T12:00:00.000Z', lectures });
  }

  it("débloque Automne Frissonnant pour une lecture d'horreur datée d'Halloween", () => {
    expect(seuls([archiveAvec(lecturesLe('2027-10-31T20:00:00.000Z', 1, 'horreur'))], HALLOWEEN)).toEqual(
      FRISSONNANT
    );
  });

  it.each([
    ['2027-10-24T00:00:00.000Z', true],
    ['2027-10-23T23:59:59.000Z', false],
    ['2027-10-31T23:59:59.000Z', true],
    ['2027-11-01T00:00:00.000Z', false],
  ])("pour une lecture d'horreur datée du %s, Automne Frissonnant est débloqué : %s", (date, attendu) => {
    expect(seuls([archiveAvec(lecturesLe(date, 1, 'horreur'))], HALLOWEEN)).toEqual(
      attendu ? FRISSONNANT : []
    );
  });

  // --- Les deux tests qui imposent le filtre de genre ---

  it("ne compte pas une lecture d'un autre genre, même datée d'Halloween", () => {
    expect(seuls([archiveAvec(lecturesLe('2027-10-31T20:00:00.000Z', 1, 'roman'))], HALLOWEEN)).toEqual([]);
  });

  it("ne mélange pas les genres : l'horreur hors fenêtre et un autre genre dans la fenêtre ne suffisent pas", () => {
    expect(
      seuls(
        [
          archiveAvec([
            ...lecturesLe('2027-10-20T20:00:00.000Z', 1, 'horreur'),
            ...lecturesLe('2027-10-28T20:00:00.000Z', 3, 'roman'),
          ]),
        ],
        HALLOWEEN
      )
    ).toEqual([]);
  });
});

describe('calculerAvancementBadge : badges fondés sur les lectures', () => {
  const DATE_ACTIVATION = new Date('2026-01-01T00:00:00Z');
  const AVENT: DefinitionBadge = {
    id: 'calendrier-de-l-avent',
    type: 'quantitatif',
    champ: 'lectures',
    seuil: 24,
    fenetre: { type: 'saison', debut: { mois: 12, jour: 1 }, fin: { mois: 12, jour: 31 } },
  };
  const HALLOWEEN: DefinitionBadge = {
    id: 'automne-frissonnant',
    type: 'quantitatif',
    champ: 'lectures',
    genre: 'horreur',
    seuil: 1,
    fenetre: { type: 'saison', debut: { mois: 10, jour: 24 }, fin: { mois: 10, jour: 31 } },
  };

  function lectures(date: string, nombre: number, genre = 'roman'): LectureArchivee[] {
    return Array.from({ length: nombre }, (_, i) => ({ livre: `Livre ${i}`, date, genre }));
  }

  function avancement(badge: DefinitionBadge, archives: BingoArchive[], maintenant: string) {
    return calculerAvancementBadge({
      badge,
      archives,
      dateActivationBadges: DATE_ACTIVATION,
      maintenant: new Date(maintenant),
    });
  }

  it('compte les lectures de décembre en cours', () => {
    const archive = creerArchive({
      dateArchivage: '2027-12-12T12:00:00.000Z',
      lectures: lectures('2027-12-10T09:00:00.000Z', 12),
    });

    expect(avancement(AVENT, [archive], '2027-12-15T12:00:00Z')).toEqual({ valeur: 12, seuil: 24 });
  });

  it("affiche 0 hors de la fenêtre, même si des lectures d'un décembre passé existent", () => {
    const archive = creerArchive({
      dateArchivage: '2027-12-12T12:00:00.000Z',
      lectures: lectures('2027-12-10T09:00:00.000Z', 12),
    });

    expect(avancement(AVENT, [archive], '2028-03-15T12:00:00Z')).toEqual({ valeur: 0, seuil: 24 });
  });

  it("ne compte pas les lectures d'un autre décembre", () => {
    const archive = creerArchive({
      dateArchivage: '2027-12-12T12:00:00.000Z',
      lectures: [...lectures('2026-12-10T09:00:00.000Z', 5), ...lectures('2027-12-10T09:00:00.000Z', 7)],
    });

    expect(avancement(AVENT, [archive], '2027-12-15T12:00:00Z')).toEqual({ valeur: 7, seuil: 24 });
  });

  it("compte, pour Halloween, les seules lectures d'horreur de la fenêtre en cours", () => {
    const archive = creerArchive({
      dateArchivage: '2027-11-02T12:00:00.000Z',
      lectures: [
        ...lectures('2027-10-30T20:00:00.000Z', 1, 'horreur'),
        ...lectures('2027-10-30T20:00:00.000Z', 4, 'roman'),
        ...lectures('2027-10-10T20:00:00.000Z', 2, 'horreur'),
      ],
    });

    expect(avancement(HALLOWEEN, [archive], '2027-10-31T12:00:00Z')).toEqual({ valeur: 1, seuil: 1 });
  });

  it("ignore les lectures d'un bingo abandonné, comme le déblocage", () => {
    const archive = creerArchive({
      statut: 'abandonne',
      dureeMs: null,
      dateArchivage: '2027-12-12T12:00:00.000Z',
      lectures: lectures('2027-12-10T09:00:00.000Z', 12),
    });

    expect(avancement(AVENT, [archive], '2027-12-15T12:00:00Z')).toEqual({ valeur: 0, seuil: 24 });
  });
});

describe('badges de lectures sans fenêtre de saison', () => {
  const DATE_ACTIVATION = new Date('2026-01-01T00:00:00Z');
  const SANS_FENETRE: DefinitionBadge = {
    id: 'lecteur-assidu',
    type: 'quantitatif',
    champ: 'lectures',
    seuil: 2,
  };
  const SUR_2027: DefinitionBadge = {
    id: 'lecteur-2027',
    type: 'quantitatif',
    champ: 'lectures',
    seuil: 4,
    fenetre: { type: 'anneeCivile', annee: 2027 },
  };

  function lecturesLe(date: string, nombre: number): LectureArchivee[] {
    return Array.from({ length: nombre }, (_, i) => ({ livre: `Livre ${i}`, date, genre: 'roman' }));
  }

  function debloques(badge: DefinitionBadge, archives: BingoArchive[]) {
    return calculerBadgesDebloques({
      archives,
      catalogue: [badge],
      dateActivationBadges: DATE_ACTIVATION,
      progressionActuelle: { badgesDebloques: [] },
    });
  }

  it('compte toutes les lectures, sans tenir compte de leur date, quand il n\'y a pas de fenêtre', () => {
    const archive = creerArchive({
      dateArchivage: '2027-03-01T12:00:00.000Z',
      lectures: [...lecturesLe('2026-05-01T09:00:00.000Z', 1), ...lecturesLe('2027-02-01T09:00:00.000Z', 1)],
    });

    expect(debloques(SANS_FENETRE, [archive])).toEqual([{ id: 'lecteur-assidu', notifie: false }]);
  });

  it("ne compte rien pour une archive sans lectures, créée avant l'enrichissement", () => {
    expect(debloques({ ...SANS_FENETRE, seuil: 1 }, [creerArchive({ dateArchivage: '2027-03-01T12:00:00.000Z' })])).toEqual([]);
  });

  it("ne compte que l'année civile de la fenêtre, et ne mélange pas deux années", () => {
    const archive = creerArchive({
      dateArchivage: '2028-02-01T12:00:00.000Z',
      lectures: [...lecturesLe('2027-06-01T09:00:00.000Z', 3), ...lecturesLe('2028-01-10T09:00:00.000Z', 3)],
    });

    expect(debloques(SUR_2027, [archive])).toEqual([]);
    expect(debloques({ ...SUR_2027, seuil: 3 }, [archive])).toEqual([{ id: 'lecteur-2027', notifie: false }]);
  });

  it("calcule l'avancement d'un badge de lectures sans fenêtre sur toutes les lectures", () => {
    const archive = creerArchive({
      dateArchivage: '2027-03-01T12:00:00.000Z',
      lectures: lecturesLe('2027-02-01T09:00:00.000Z', 3),
    });

    expect(
      calculerAvancementBadge({
        badge: SANS_FENETRE,
        archives: [archive],
        dateActivationBadges: DATE_ACTIVATION,
        maintenant: new Date('2027-06-01T12:00:00Z'),
      })
    ).toEqual({ valeur: 3, seuil: 2 });
  });

  it("calcule l'avancement d'un badge de lectures sur une année civile", () => {
    const archive = creerArchive({
      dateArchivage: '2027-12-01T12:00:00.000Z',
      lectures: [...lecturesLe('2026-12-20T09:00:00.000Z', 2), ...lecturesLe('2027-02-01T09:00:00.000Z', 3)],
    });

    expect(
      calculerAvancementBadge({
        badge: SUR_2027,
        archives: [archive],
        dateActivationBadges: DATE_ACTIVATION,
        maintenant: new Date('2027-06-01T12:00:00Z'),
      })
    ).toEqual({ valeur: 3, seuil: 4 });
  });
});