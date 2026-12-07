import { describe, it, expect, afterEach, vi } from 'vitest';
import { archiverBingo, calculerStatistiques } from './litto-bingo-archive';
import { genererGrille, cocherCase, enregistrerPagesLivre, type Consigne, type Grille } from './litto-bingo';
import { creerArchive } from './litto-bingo-test-utils';

function creerConsignes(prefixe: string, genre: string, count = 25): Consigne[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `${prefixe}-${i}`,
    texte: `Consigne ${prefixe} ${i}`,
    genre,
  }));
}

describe('archiverBingo', () => {
  it('retourne un objet non nul pour une grille valide', () => {
    const grille = genererGrille(creerConsignes('c', 'roman'))!;
    const debut = new Date('2026-01-01T00:00:00Z');
    const fin = new Date('2026-01-03T00:00:00Z');

    const resultat = archiverBingo(grille, 'abandonne', debut, fin);

    expect(resultat).not.toBeNull();
  });

  it('génère des id distincts pour deux grilles archivées séparément', () => {
    const grille1 = genererGrille(creerConsignes('a', 'roman'))!;
    const grille2 = genererGrille(creerConsignes('b', 'policier'))!;
    const debut = new Date('2026-01-01T00:00:00Z');
    const fin = new Date('2026-01-03T00:00:00Z');

    const archive1 = archiverBingo(grille1, 'abandonne', debut, fin);
    const archive2 = archiverBingo(grille2, 'abandonne', debut, fin);

    expect(archive1.id).not.toBe(archive2.id);
  });

  it('reflète le statut fourni en paramètre', () => {
    const grille = genererGrille(creerConsignes('c', 'roman'))!;
    const debut = new Date('2026-01-01T00:00:00Z');
    const fin = new Date('2026-01-03T00:00:00Z');

    const archiveComplete = archiverBingo(grille, 'complete', debut, fin);
    const archiveAbandonnee = archiverBingo(grille, 'abandonne', debut, fin);

    expect(archiveComplete.statut).toBe('complete');
    expect(archiveAbandonnee.statut).toBe('abandonne');
  });

  it('reflète la taille de la grille (4x4)', () => {
    const grille = genererGrille(creerConsignes('c', 'roman', 16), { taille: 4 })!;
    const debut = new Date('2026-01-01T00:00:00Z');
    const fin = new Date('2026-01-03T00:00:00Z');

    const archive = archiverBingo(grille, 'abandonne', debut, fin);

    expect(archive.taille).toBe(4);
  });

  it('déduit les genres distincts représentés dans la grille, sans doublon', () => {
    const consignesRoman = creerConsignes('r', 'roman', 13);
    const consignesPolicier = creerConsignes('p', 'policier', 12);
    const grille = genererGrille([...consignesRoman, ...consignesPolicier])!;
    const debut = new Date('2026-01-01T00:00:00Z');
    const fin = new Date('2026-01-03T00:00:00Z');

    const archive = archiverBingo(grille, 'abandonne', debut, fin);

    expect(archive.genres.sort()).toEqual(['policier', 'roman']);
  });

  it('compte le nombre de cases cochées', () => {
    const grille = genererGrille(creerConsignes('c', 'roman'))!;
    for (let i = 0; i < 10; i++) {
      cocherCase(grille, i, `Livre ${i}`);
    }
    const debut = new Date('2026-01-01T00:00:00Z');
    const fin = new Date('2026-01-03T00:00:00Z');

    const archive = archiverBingo(grille, 'abandonne', debut, fin);

    expect(archive.casesCompletees).toBe(10);
  });

  it('déduplique les livres lus plusieurs fois sur des cases différentes', () => {
    const grille = genererGrille(creerConsignes('c', 'roman'))!;
    cocherCase(grille, 0, 'Dune');
    cocherCase(grille, 1, 'Dune');
    cocherCase(grille, 2, '1984');
    const debut = new Date('2026-01-01T00:00:00Z');
    const fin = new Date('2026-01-03T00:00:00Z');

    const archive = archiverBingo(grille, 'abandonne', debut, fin);

    expect(archive.livresLus.sort()).toEqual(['1984', 'Dune']);
  });

  it('somme les pages renseignées en ignorant celles non renseignées', () => {
    const grille = genererGrille(creerConsignes('c', 'roman'))!;
    cocherCase(grille, 0, 'Dune');
    enregistrerPagesLivre(grille, 0, 412);
    cocherCase(grille, 1, 'Livre sans pages');
    cocherCase(grille, 2, '1984');
    enregistrerPagesLivre(grille, 2, 328);
    const debut = new Date('2026-01-01T00:00:00Z');
    const fin = new Date('2026-01-03T00:00:00Z');

    const archive = archiverBingo(grille, 'abandonne', debut, fin);

    expect(archive.pagesTotales).toBe(740);
  });

  it('la durée est null quand le statut est abandonné', () => {
    const grille = genererGrille(creerConsignes('c', 'roman'))!;
    const debut = new Date('2026-01-01T00:00:00Z');
    const fin = new Date('2026-01-03T00:00:00Z');

    const archive = archiverBingo(grille, 'abandonne', debut, fin);

    expect(archive.dureeMs).toBeNull();
  });
  
  it('calcule la durée en millisecondes entre le début et la fin quand le statut est complété', () => {
    const grille = genererGrille(creerConsignes('c', 'roman'))!;
    const debut = new Date('2026-01-01T00:00:00Z');
    const fin = new Date('2026-01-03T00:00:00Z'); // 2 jours plus tard

    const archive = archiverBingo(grille, 'complete', debut, fin);

    expect(archive.dureeMs).toBe(2 * 24 * 60 * 60 * 1000);
  });
  
  it('reflète le compteur de cases renouvelées de la grille', () => {
    const grille = genererGrille(creerConsignes('c', 'roman'))!;
    grille.casesRenouveleesUtilisees = 2;
    const debut = new Date('2026-01-01T00:00:00Z');
    const fin = new Date('2026-01-03T00:00:00Z');

    const archive = archiverBingo(grille, 'abandonne', debut, fin);

    expect(archive.casesRenouveleesUtilisees).toBe(2);
  });
});

describe('calculerStatistiques', () => {
  it('retourne des statistiques à zéro pour un historique vide', () => {
    const stats = calculerStatistiques([]);

    expect(stats.totalBingosCompletes).toBe(0);
    expect(stats.totalBingosAbandonnes).toBe(0);
    expect(stats.totalCasesCompletees).toBe(0);
    expect(stats.totalLivresDistincts).toBe(0);
    expect(stats.totalPagesLues).toBe(0);
    expect(stats.totalCasesRenouvelees).toBe(0);
    expect(stats.dureeMoyenneMs).toBeNull();
    expect(stats.genreLePlusRapide).toBeNull();
    expect(stats.genreLePlusLent).toBeNull();
  });

  it('compte séparément les bingos complétés et abandonnés', () => {
    const grille = genererGrille(creerConsignes('c', 'roman'))!;
    const debut = new Date('2026-01-01T00:00:00Z');
    const fin = new Date('2026-01-02T00:00:00Z');

    const archives = [
      archiverBingo(grille, 'complete', debut, fin),
      archiverBingo(grille, 'complete', debut, fin),
      archiverBingo(grille, 'complete', debut, fin),
      archiverBingo(grille, 'abandonne', debut, fin),
      archiverBingo(grille, 'abandonne', debut, fin),
    ];

    const stats = calculerStatistiques(archives);

    expect(stats.totalBingosCompletes).toBe(3);
    expect(stats.totalBingosAbandonnes).toBe(2);
  });
  
    it('calcule la durée moyenne en ignorant les bingos abandonnés', () => {
    const grille = genererGrille(creerConsignes('c', 'roman'))!;
    const debut = new Date('2026-01-01T00:00:00Z');

    const archives = [
      archiverBingo(grille, 'complete', debut, new Date('2026-01-03T00:00:00Z')), // 2 jours
      archiverBingo(grille, 'complete', debut, new Date('2026-01-05T00:00:00Z')), // 4 jours
      archiverBingo(grille, 'abandonne', debut, new Date('2026-01-10T00:00:00Z')), // dureeMs = null
    ];

    const stats = calculerStatistiques(archives);

    expect(stats.dureeMoyenneMs).toBe(3 * 24 * 60 * 60 * 1000); // moyenne de (2+4)/2 = 3 jours
  });
  
    it('identifie le genre le plus rapide et le plus lent en moyenne', () => {
    const grillePolicier = genererGrille(creerConsignes('p', 'policier'))!;
    const grilleSfff = genererGrille(creerConsignes('s', 'sfff'))!;
    const debut = new Date('2026-01-01T00:00:00Z');

    const archives = [
      archiverBingo(grillePolicier, 'complete', debut, new Date('2026-01-02T00:00:00Z')), // 1 jour
      archiverBingo(grillePolicier, 'complete', debut, new Date('2026-01-02T00:00:00Z')), // 1 jour
      archiverBingo(grilleSfff, 'complete', debut, new Date('2026-01-06T00:00:00Z')), // 5 jours
      archiverBingo(grilleSfff, 'complete', debut, new Date('2026-01-06T00:00:00Z')), // 5 jours
    ];

    const stats = calculerStatistiques(archives);

    expect(stats.genreLePlusRapide).toBe('policier');
    expect(stats.genreLePlusLent).toBe('sfff');
  });
  
    it('retourne null pour genreLePlusRapide et genreLePlusLent sans aucun bingo complété', () => {
    const grille = genererGrille(creerConsignes('c', 'roman'))!;
    const debut = new Date('2026-01-01T00:00:00Z');
    const fin = new Date('2026-01-02T00:00:00Z');

    const archives = [archiverBingo(grille, 'abandonne', debut, fin)];

    const stats = calculerStatistiques(archives);

    expect(stats.genreLePlusRapide).toBeNull();
    expect(stats.genreLePlusLent).toBeNull();
  });
  
    it('compte les livres distincts lus à travers toutes les archives, sans doublon', () => {
    const grille1 = genererGrille(creerConsignes('a', 'roman'))!;
    cocherCase(grille1, 0, 'Dune');
    cocherCase(grille1, 1, '1984');

    const grille2 = genererGrille(creerConsignes('b', 'policier'))!;
    cocherCase(grille2, 0, 'Dune'); // relu dans un bingo différent
    cocherCase(grille2, 1, 'Le Nom de la Rose');

    const debut = new Date('2026-01-01T00:00:00Z');
    const fin = new Date('2026-01-02T00:00:00Z');

    const archives = [
      archiverBingo(grille1, 'complete', debut, fin),
      archiverBingo(grille2, 'complete', debut, fin),
    ];

    const stats = calculerStatistiques(archives);

    expect(stats.totalLivresDistincts).toBe(3); // Dune, 1984, Le Nom de la Rose
  });
  
    it('cumule cases complétées, pages lues et cases renouvelées sur toutes les archives', () => {
    const grille1 = genererGrille(creerConsignes('a', 'roman'))!;
    cocherCase(grille1, 0, 'Dune');
    enregistrerPagesLivre(grille1, 0, 400);
    cocherCase(grille1, 1, '1984');
    grille1.casesRenouveleesUtilisees = 1;

    const grille2 = genererGrille(creerConsignes('b', 'policier'))!;
    cocherCase(grille2, 0, 'Le Nom de la Rose');
    enregistrerPagesLivre(grille2, 0, 500);
    grille2.casesRenouveleesUtilisees = 2;

    const debut = new Date('2026-01-01T00:00:00Z');
    const fin = new Date('2026-01-02T00:00:00Z');

    const archives = [
      archiverBingo(grille1, 'complete', debut, fin),
      archiverBingo(grille2, 'complete', debut, fin),
    ];

    const stats = calculerStatistiques(archives);

    expect(stats.totalCasesCompletees).toBe(3); // 2 + 1
    expect(stats.totalPagesLues).toBe(900); // 400 + 500
    expect(stats.totalCasesRenouvelees).toBe(3); // 1 + 2
  });
});

describe('archiverBingo : lectures datées', () => {
  const DEBUT = new Date('2026-01-01T00:00:00Z');
  const FIN = new Date('2026-01-03T00:00:00Z');

  afterEach(() => {
    vi.useRealTimers();
  });

  function cocherLe(grille: Grille, date: string, position: number, livre: string) {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(date));
    cocherCase(grille, position, livre);
  }
  
  it('retourne une liste de lectures vide pour une grille sans aucune lecture', () => {
    const grille = genererGrille(creerConsignes('c', 'roman'))!;

    const archive = archiverBingo(grille, 'abandonne', DEBUT, FIN);

    expect(archive.lectures).toEqual([]);
  });
  it('conserve une lecture avec son titre, sa date et le genre de la case', () => {
    const grille = genererGrille(creerConsignes('c', 'roman'))!;
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-03-10T09:00:00.000Z'));
    cocherCase(grille, 0, 'Dune');

    const archive = archiverBingo(grille, 'abandonne', DEBUT, FIN);

    expect(archive.lectures).toEqual([
      { livre: 'Dune', date: '2026-03-10T09:00:00.000Z', genre: 'roman' },
    ]);
  });
  it('conserve le genre propre à la consigne de chaque case', () => {
    const grille = genererGrille([
      ...creerConsignes('r', 'roman', 13),
      ...creerConsignes('p', 'policier', 12),
    ])!;
    const positionRoman = grille.cases.findIndex((c) => c.consigne.genre === 'roman');
    const positionPolicier = grille.cases.findIndex((c) => c.consigne.genre === 'policier');
    cocherLe(grille, '2026-03-10T09:00:00.000Z', positionRoman, 'Dune');
    cocherLe(grille, '2026-03-11T09:00:00.000Z', positionPolicier, 'Le Nom de la Rose');

    const archive = archiverBingo(grille, 'abandonne', DEBUT, FIN);

    expect(archive.lectures).toHaveLength(2);
    expect(archive.lectures).toEqual(
      expect.arrayContaining([
        { livre: 'Dune', date: '2026-03-10T09:00:00.000Z', genre: 'roman' },
        { livre: 'Le Nom de la Rose', date: '2026-03-11T09:00:00.000Z', genre: 'policier' },
      ])
    );
  });

  it("conserve chaque relecture d'une même case, même avec le même titre", () => {
    const grille = genererGrille(creerConsignes('c', 'roman'))!;
    cocherLe(grille, '2026-03-10T09:00:00.000Z', 0, 'Dune');
    cocherLe(grille, '2026-04-02T18:30:00.000Z', 0, 'Dune');

    const archive = archiverBingo(grille, 'abandonne', DEBUT, FIN);

    expect(archive.lectures?.map((lecture) => lecture.date)).toEqual([
      '2026-03-10T09:00:00.000Z',
      '2026-04-02T18:30:00.000Z',
    ]);
    expect(archive.livresLus).toEqual(['Dune']);
  });

  it("range les lectures de la plus ancienne à la plus récente, quelle que soit la position des cases", () => {
    const grille = genererGrille(creerConsignes('c', 'roman'))!;
    cocherLe(grille, '2026-03-10T09:00:00.000Z', 5, 'Livre 5');
    cocherLe(grille, '2026-03-11T09:00:00.000Z', 1, 'Livre 1');
    cocherLe(grille, '2026-03-09T09:00:00.000Z', 0, 'Livre 0');

    const archive = archiverBingo(grille, 'abandonne', DEBUT, FIN);

    expect(archive.lectures?.map((lecture) => lecture.livre)).toEqual([
      'Livre 0',
      'Livre 5',
      'Livre 1',
    ]);
  });
});

describe('calculerStatistiques : genre le plus rapide et le plus lent', () => {
  const JOUR = 24 * 60 * 60 * 1000;
  const bingo = (genres: string[], jours: number) =>
    creerArchive({ genres, dureeMs: jours * JOUR });

  it("fait la moyenne des durées d'un genre sur plusieurs bingos, et non leur produit", () => {
    const stats = calculerStatistiques([bingo(['roman'], 1), bingo(['roman'], 3), bingo(['policier'], 3)]);

    expect(stats.genreLePlusRapide).toBe('roman');
    expect(stats.genreLePlusLent).toBe('policier');
  });

  it("identifie les deux genres extrêmes même quand le plus rapide n'est pas le premier et le plus lent n'est pas le dernier", () => {
    const stats = calculerStatistiques([bingo(['policier'], 3), bingo(['roman'], 1), bingo(['manga'], 2)]);

    expect(stats.genreLePlusRapide).toBe('roman');
    expect(stats.genreLePlusLent).toBe('policier');
  });

  it('garde le premier genre rencontré quand deux genres ont exactement la même moyenne', () => {
    const stats = calculerStatistiques([bingo(['roman'], 2), bingo(['policier'], 2)]);

    expect(stats.genreLePlusRapide).toBe('roman');
    expect(stats.genreLePlusLent).toBe('roman');
  });
});