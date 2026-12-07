import { describe, it, expect } from 'vitest';
import {
  listerLivresLus,
  listerLivresParDate,
  normaliserTitre,
  regrouperLivresParBingo,
} from './litto-bingo-livres';
import { creerArchive } from './litto-bingo-test-utils';
import { calculerStatistiques } from './litto-bingo-archive';

describe('normaliserTitre', () => {
  it('retourne une chaîne vide pour un titre vide', () => {
    expect(normaliserTitre('')).toBe('');
  });
  it('ramène un titre en minuscules', () => {
    expect(normaliserTitre('DUNE')).toBe('dune');
  });
  it('retire les espaces en début et en fin de titre', () => {
    expect(normaliserTitre('  Dune \t')).toBe('dune');
  });
  it('réduit les espaces multiples à l’intérieur du titre à un seul', () => {
    expect(normaliserTitre('Le  Petit \t  Prince')).toBe('le petit prince');
  });
  it('ignore les accents, y compris ceux saisis en deux caractères', () => {
    const accentPrecompose = 'Éclair'; 
    const accentDecompose = 'E\u0301clair'; 
    expect(normaliserTitre(accentPrecompose)).toBe('eclair');
    expect(normaliserTitre(accentDecompose)).toBe('eclair');
    expect(normaliserTitre('Cœur à vif')).toBe('cœur a vif');
  });
  it('ramène les apostrophes typographiques à l’apostrophe droite', () => {
    expect(normaliserTitre('L’Étranger')).toBe("l'etranger");
    expect(normaliserTitre('L\u02BCÉtranger')).toBe("l'etranger");
  });
  it('traite les espaces insécables comme des espaces ordinaires', () => {
    expect(normaliserTitre('\u00A0Le\u00A0Petit\u202FPrince\u00A0')).toBe('le petit prince');
  });
});

describe('listerLivresLus', () => {
  it("retourne une liste vide quand il n'y a aucune archive", () => {
    expect(listerLivresLus([], 'fr')).toEqual([]);
  });
  it('liste un livre présent dans une seule archive, sans titre proche', () => {
    expect(listerLivresLus([creerArchive({ livresLus: ['Dune'] })], 'fr')).toEqual([
      { titre: 'Dune', nombreBingos: 1, similaires: [] },
    ]);
  });
  it('regroupe un même titre présent dans plusieurs bingos et compte ces bingos', () => {
    const resultat = listerLivresLus(
      [
        creerArchive({ livresLus: ['Dune', 'Alice'] }),
        creerArchive({ livresLus: ['Dune'] }),
        creerArchive({ livresLus: ['Dune', 'Zorro'] }),
      ],
      'fr'
    );
    expect(resultat).toHaveLength(3);
    expect(resultat.find((livre) => livre.titre === 'Dune')?.nombreBingos).toBe(3);
    expect(resultat.find((livre) => livre.titre === 'Alice')?.nombreBingos).toBe(1);
  });
  it('trie les titres par ordre alphabétique de la langue, sans tenir compte de la casse ni des accents', () => {
    const resultat = listerLivresLus(
      [creerArchive({ livresLus: ['Zorro', 'élan', 'Alice', 'Éclair', 'bambi'] })],
      'fr'
    );
    expect(resultat.map((livre) => livre.titre)).toEqual([
      'Alice',
      'bambi',
      'Éclair',
      'élan',
      'Zorro',
    ]);
  });
  it('signale comme proches, sans les fusionner, les titres qui ne diffèrent que par la casse, les espaces ou les accents', () => {
    const resultat = listerLivresLus(
      [
        creerArchive({ livresLus: ['Dune', 'Alice'] }),
        creerArchive({ livresLus: ['dune ', 'Éclair'] }),
        creerArchive({ livresLus: ['Eclair'] }),
      ],
      'fr'
    );
    const similairesDe = (titre: string) => resultat.find((livre) => livre.titre === titre)?.similaires;
    expect(resultat).toHaveLength(5);
    expect(similairesDe('Dune')).toEqual(['dune ']);
    expect(similairesDe('dune ')).toEqual(['Dune']);
    expect(similairesDe('Éclair')).toEqual(['Eclair']);
    expect(similairesDe('Eclair')).toEqual(['Éclair']);
    expect(similairesDe('Alice')).toEqual([]);
  });
  it("compte un titre répété dans un même bingo comme un seul bingo", () => {
    const resultat = listerLivresLus([creerArchive({ livresLus: ['Dune', 'Dune'] })], 'fr');
    expect(resultat).toEqual([{ titre: 'Dune', nombreBingos: 1, similaires: [] }]);
  });
  it('inclut les livres des bingos abandonnés, comme la statistique', () => {
    const resultat = listerLivresLus(
      [
        creerArchive({ livresLus: ['Alice'] }),
        creerArchive({ statut: 'abandonne', dureeMs: null, livresLus: ['Zorro'] }),
      ],
      'fr'
    );
    expect(resultat.map((livre) => livre.titre)).toEqual(['Alice', 'Zorro']);
  });
  it("garde l'ordre d'apparition pour deux titres que la langue juge égaux (casse ou accent)", () => {
    const premierAccentue = listerLivresLus(
      [creerArchive({ livresLus: ['Éclair'] }), creerArchive({ livresLus: ['Eclair'] })],
      'fr'
    );
    const premierSimple = listerLivresLus(
      [creerArchive({ livresLus: ['Eclair'] }), creerArchive({ livresLus: ['Éclair'] })],
      'fr'
    );
    expect(premierAccentue.map((livre) => livre.titre)).toEqual(['Éclair', 'Eclair']);
    expect(premierSimple.map((livre) => livre.titre)).toEqual(['Eclair', 'Éclair']);
  });
  it("garde un titre qui n'a aucun proche avec une liste de proches vide, même quand d'autres en ont", () => {
    const resultat = listerLivresLus(
      [creerArchive({ livresLus: ['Dune', 'dune', 'Alice'] })],
      'fr'
    );
    expect(resultat.find((livre) => livre.titre === 'Alice')?.similaires).toEqual([]);
  });
  it('contient exactement autant de titres que la statistique « Livres distincts lus »', () => {
    const archives = [
      creerArchive({ livresLus: ['Dune', 'Alice', 'Éclair'] }),
      creerArchive({ statut: 'abandonne', dureeMs: null, livresLus: ['Dune', 'Zorro', 'dune ', 'Eclair'] }),
      creerArchive({ livresLus: [] }),
    ];
    expect(listerLivresLus(archives, 'fr')).toHaveLength(
      calculerStatistiques(archives).totalLivresDistincts
    );
  });
});

describe('regrouperLivresParBingo', () => {
  it("retourne une liste vide quand il n'y a aucune archive", () => {
    expect(regrouperLivresParBingo([])).toEqual([]);
  });
  it('décrit un bingo avec son statut, sa taille, sa date et ses livres', () => {
    const archive = creerArchive({
      id: 'bingo-1',
      statut: 'abandonne',
      dureeMs: null,
      taille: 3,
      dateArchivage: '2027-03-10T12:00:00.000Z',
      livresLus: ['Dune', 'Alice'],
    });
    expect(regrouperLivresParBingo([archive])).toEqual([
      {
        id: 'bingo-1',
        statut: 'abandonne',
        taille: 3,
        dateArchivage: '2027-03-10T12:00:00.000Z',
        livres: ['Dune', 'Alice'],
      },
    ]);
  });
  it("range les bingos par date d'archivage, du plus ancien au plus récent, quel que soit l'ordre fourni", () => {
    const resultat = regrouperLivresParBingo([
      creerArchive({ id: 'recent', dateArchivage: '2027-03-10T12:00:00.000Z' }),
      creerArchive({ id: 'ancien', dateArchivage: '2027-01-05T08:00:00.000Z' }),
      creerArchive({ id: 'milieu', dateArchivage: '2027-02-20T18:00:00.000Z' }),
    ]);
    expect(resultat.map((bingo) => bingo.id)).toEqual(['ancien', 'milieu', 'recent']);
  });
  it("place en premier une archive sans date d'archivage, créée avant l'ajout de ce champ", () => {
    const resultat = regrouperLivresParBingo([
      creerArchive({ id: 'datee', dateArchivage: '2027-01-05T08:00:00.000Z' }),
      creerArchive({ id: 'sans-date', dateArchivage: undefined as unknown as string }),
    ]);
    expect(resultat.map((bingo) => bingo.id)).toEqual(['sans-date', 'datee']);
    expect(resultat[0].dateArchivage).toBeUndefined();
  });
  it("garde l'ordre fourni pour deux archives sans date, sans rendre le tri indéterminé", () => {
    const sansDate = (id: string) =>
      creerArchive({ id, dateArchivage: undefined as unknown as string });
    expect(
      regrouperLivresParBingo([sansDate('a'), sansDate('b'), sansDate('c')]).map((bingo) => bingo.id)
    ).toEqual(['a', 'b', 'c']);
    expect(
      regrouperLivresParBingo([sansDate('c'), sansDate('a'), sansDate('b')]).map((bingo) => bingo.id)
    ).toEqual(['c', 'a', 'b']);
  });
  it("garde l'ordre fourni pour deux archives de même date", () => {
    const resultat = regrouperLivresParBingo([
      creerArchive({ id: 'premier', dateArchivage: '2027-01-05T08:00:00.000Z' }),
      creerArchive({ id: 'second', dateArchivage: '2027-01-05T08:00:00.000Z' }),
    ]);
    expect(resultat.map((bingo) => bingo.id)).toEqual(['premier', 'second']);
  });
  it("range une archive sans date avant celles qui en ont, même quand elle arrive en dernier ou au milieu", () => {
    const resultat = regrouperLivresParBingo([
      creerArchive({ id: 'a', dateArchivage: '2027-02-01T00:00:00.000Z' }),
      creerArchive({ id: 'sans', dateArchivage: undefined as unknown as string }),
      creerArchive({ id: 'b', dateArchivage: '2027-01-01T00:00:00.000Z' }),
    ]);

    expect(resultat.map((bingo) => bingo.id)).toEqual(['sans', 'b', 'a']);
  });
  it("ne modifie pas la liste d'archives reçue ni les listes de livres de ses archives", () => {
    const archives = [
      creerArchive({ id: 'b', dateArchivage: '2027-02-01T00:00:00.000Z', livresLus: ['Dune'] }),
      creerArchive({ id: 'a', dateArchivage: '2027-01-01T00:00:00.000Z', livresLus: ['Alice'] }),
    ];
    const resultat = regrouperLivresParBingo(archives);
    resultat[0].livres.push('Intrus');

    expect(archives.map((archive) => archive.id)).toEqual(['b', 'a']);
    expect(archives[1].livresLus).toEqual(['Alice']);
  });
  it("décrit chaque bingo avec ses propres livres, sans mélanger ceux de deux archives", () => {
    const resultat = regrouperLivresParBingo([
      creerArchive({ id: 'a', dateArchivage: '2027-01-01T00:00:00.000Z', livresLus: ['Dune', 'Alice'] }),
      creerArchive({ id: 'b', dateArchivage: '2027-02-01T00:00:00.000Z', livresLus: ['Zorro'] }),
    ]);
    expect(resultat.map((bingo) => bingo.livres)).toEqual([['Dune', 'Alice'], ['Zorro']]);
  });
});

describe('listerLivresParDate', () => {
  it("retourne une liste vide quand il n'y a aucune archive", () => {
    expect(listerLivresParDate([], 'fr')).toEqual([]);
  });
  it('liste un titre avec la date de sa lecture', () => {
    const archive = creerArchive({
      livresLus: ['Dune'],
      lectures: [{ livre: 'Dune', date: '2027-03-10T09:00:00.000Z', genre: 'roman' }],
    });
    expect(listerLivresParDate([archive], 'fr')).toEqual([
      { titre: 'Dune', premiereLecture: '2027-03-10T09:00:00.000Z' },
    ]);
  });
  it("liste un titre sans date quand l'archive n'a aucune lecture, créée avant l'enrichissement", () => {
    const ancienne = creerArchive({ livresLus: ['Dune'] });
    expect(listerLivresParDate([ancienne], 'fr')).toEqual([
      { titre: 'Dune', premiereLecture: undefined },
    ]);
  });
  it("ne confond pas deux titres proches : la date d'un titre n'est pas celle de son voisin", () => {
    const archive = creerArchive({
      livresLus: ['Dune', 'dune'],
      lectures: [
        { livre: 'Dune', date: '2027-03-10T09:00:00.000Z', genre: 'roman' },
        { livre: 'dune', date: '2027-05-01T09:00:00.000Z', genre: 'roman' },
      ],
    });
    const resultat = listerLivresParDate([archive], 'fr');
    expect(resultat.find((livre) => livre.titre === 'Dune')?.premiereLecture).toBe('2027-03-10T09:00:00.000Z');
    expect(resultat.find((livre) => livre.titre === 'dune')?.premiereLecture).toBe('2027-05-01T09:00:00.000Z');
  });
  it("retient la lecture la plus ancienne d'un titre lu plusieurs fois, quel que soit l'ordre des archives", () => {
    const recente = creerArchive({
      livresLus: ['Dune'],
      lectures: [{ livre: 'Dune', date: '2027-06-01T09:00:00.000Z', genre: 'roman' }],
    });
    const ancienne = creerArchive({
      livresLus: ['Dune'],
      lectures: [{ livre: 'Dune', date: '2027-02-01T09:00:00.000Z', genre: 'roman' }],
    });
    expect(listerLivresParDate([recente, ancienne], 'fr')[0].premiereLecture).toBe('2027-02-01T09:00:00.000Z');
  });

  it("retient la lecture la plus ancienne d'un titre relu dans un même bingo", () => {
    const archive = creerArchive({
      livresLus: ['Dune'],
      lectures: [
        { livre: 'Dune', date: '2027-04-01T09:00:00.000Z', genre: 'roman' },
        { livre: 'Dune', date: '2027-01-01T09:00:00.000Z', genre: 'roman' },
      ],
    });
    expect(listerLivresParDate([archive], 'fr')[0].premiereLecture).toBe('2027-01-01T09:00:00.000Z');
  });
  it('range les titres de la lecture la plus ancienne à la plus récente', () => {
    const archive = creerArchive({
      livresLus: ['Alice', 'Zorro', 'Dune'],
      lectures: [
        { livre: 'Zorro', date: '2027-01-01T09:00:00.000Z', genre: 'roman' },
        { livre: 'Dune', date: '2027-02-01T09:00:00.000Z', genre: 'roman' },
        { livre: 'Alice', date: '2027-03-01T09:00:00.000Z', genre: 'roman' },
      ],
    });

    expect(listerLivresParDate([archive], 'fr').map((livre) => livre.titre)).toEqual([
      'Zorro',
      'Dune',
      'Alice',
    ]);
  });

  it("range en premier les titres sans date, qui sont forcément plus anciens que les lectures datées", () => {
    const ancienne = creerArchive({ livresLus: ['Zorro'] });
    const recente = creerArchive({
      livresLus: ['Alice'],
      lectures: [{ livre: 'Alice', date: '2027-03-01T09:00:00.000Z', genre: 'roman' }],
    });

    expect(listerLivresParDate([recente, ancienne], 'fr').map((livre) => livre.titre)).toEqual([
      'Zorro',
      'Alice',
    ]);
  });

  it("départage par ordre alphabétique de la langue les titres de même instant ou sans date", () => {
    const archive = creerArchive({
      livresLus: ['Zorro', 'Éclair', 'Alice', 'Dune'],
      lectures: [
        { livre: 'Dune', date: '2027-03-01T09:00:00.000Z', genre: 'roman' },
        { livre: 'Éclair', date: '2027-03-01T09:00:00.000Z', genre: 'roman' },
      ],
    });

    expect(listerLivresParDate([archive], 'fr').map((livre) => livre.titre)).toEqual([
      'Alice',
      'Zorro',
      'Dune',
      'Éclair',
    ]);
  });

  it("garde un titre présent dans un ancien bingo sans date et dans un bingo daté, avec la date connue", () => {
    const ancienne = creerArchive({ livresLus: ['Dune'] });
    const recente = creerArchive({
      livresLus: ['Dune'],
      lectures: [{ livre: 'Dune', date: '2027-03-01T09:00:00.000Z', genre: 'roman' }],
    });

    expect(listerLivresParDate([ancienne, recente], 'fr')).toEqual([
      { titre: 'Dune', premiereLecture: '2027-03-01T09:00:00.000Z' },
    ]);
  });
  it('contient exactement les mêmes titres que listerLivresLus et que la statistique', () => {
    const archives = [
      creerArchive({
        livresLus: ['Dune', 'Alice', 'Éclair'],
        lectures: [{ livre: 'Dune', date: '2027-03-01T09:00:00.000Z', genre: 'roman' }],
      }),
      creerArchive({ statut: 'abandonne', dureeMs: null, livresLus: ['Zorro', 'dune '] }),
    ];

    const titresParDate = listerLivresParDate(archives, 'fr').map((livre) => livre.titre).sort();
    const titresAlphabetiques = listerLivresLus(archives, 'fr').map((livre) => livre.titre).sort();

    expect(titresParDate).toEqual(titresAlphabetiques);
    expect(titresParDate).toHaveLength(calculerStatistiques(archives).totalLivresDistincts);
  });

  it("ne modifie pas les archives reçues", () => {
    const archives = [
      creerArchive({
        livresLus: ['Dune'],
        lectures: [{ livre: 'Dune', date: '2027-03-01T09:00:00.000Z', genre: 'roman' }],
      }),
    ];
    const avant = JSON.stringify(archives);

    listerLivresParDate(archives, 'fr');

    expect(JSON.stringify(archives)).toBe(avant);
  });
  it("garde la lecture la plus ancienne quand elle est rencontrée avant une plus récente, d'une archive à l'autre", () => {
    const ancienne = creerArchive({
      livresLus: ['Dune'],
      lectures: [{ livre: 'Dune', date: '2027-02-01T09:00:00.000Z', genre: 'roman' }],
    });
    const recente = creerArchive({
      livresLus: ['Dune'],
      lectures: [{ livre: 'Dune', date: '2027-06-01T09:00:00.000Z', genre: 'roman' }],
    });

    expect(listerLivresParDate([ancienne, recente], 'fr')[0].premiereLecture).toBe('2027-02-01T09:00:00.000Z');
  });

  it("garde la lecture la plus ancienne quand elle est rencontrée avant une plus récente, dans un même bingo", () => {
    const archive = creerArchive({
      livresLus: ['Dune'],
      lectures: [
        { livre: 'Dune', date: '2027-01-01T09:00:00.000Z', genre: 'roman' },
        { livre: 'Dune', date: '2027-04-01T09:00:00.000Z', genre: 'roman' },
      ],
    });

    expect(listerLivresParDate([archive], 'fr')[0].premiereLecture).toBe('2027-01-01T09:00:00.000Z');
  });
});