import { describe, it, expect } from 'vitest';
import {
  PERIODES_SAISONS,
  anneeDeDebutDePeriode,
  estDansPeriodeAnnuelle,
  saisonDe,
  type Saison,
} from './litto-bingo-saisons';

describe('saisonDe', () => {
  it('classe une date de mai dans le printemps', () => {
    expect(saisonDe(new Date('2027-05-15T12:00:00Z'))).toBe('printemps');
  });
  it.each([
    ['2027-07-15T12:00:00Z', 'ete'],
    ['2027-11-10T12:00:00Z', 'automne'],
    ['2028-01-20T12:00:00Z', 'hiver'],
  ])('classe la date %s dans la saison « %s »', (date, saison) => {
    expect(saisonDe(new Date(date))).toBe(saison);
  });
  it.each([
    // Printemps : du 20 mars 00h00 au 20 juin 23h59 (UTC)
    ['2027-03-19T23:59:59Z', 'hiver'],
    ['2027-03-20T00:00:00Z', 'printemps'],
    ['2027-06-20T23:59:59Z', 'printemps'],
    // Été : du 21 juin au 22 septembre
    ['2027-06-21T00:00:00Z', 'ete'],
    ['2027-09-22T23:59:59Z', 'ete'],
    // Automne : du 23 septembre au 20 décembre
    ['2027-09-23T00:00:00Z', 'automne'],
    ['2027-12-20T23:59:59Z', 'automne'],
    // Hiver : du 21 décembre au 19 mars
    ['2027-12-21T00:00:00Z', 'hiver'],
  ])('à la limite, la date %s appartient à la saison « %s »', (date, saison) => {
    expect(saisonDe(new Date(date))).toBe(saison);
  });
});

describe('les quatre saisons couvrent toute l\'année, sans trou ni recouvrement', () => {
  const SAISONS: Saison[] = ['printemps', 'ete', 'automne', 'hiver'];

  it('place chaque jour de deux années, bissextile comprise, dans exactement une saison', () => {
    const jour = 24 * 60 * 60 * 1000;
    const debut = Date.UTC(2027, 0, 1);
    const fin = Date.UTC(2028, 11, 31);

    for (let t = debut; t <= fin; t += jour) {
      const date = new Date(t);
      const appartenances = SAISONS.filter((s) => estDansPeriodeAnnuelle(date, PERIODES_SAISONS[s]));

      expect(appartenances, date.toISOString()).toHaveLength(1);
      expect(saisonDe(date), date.toISOString()).toBe(appartenances[0]);
    }
  });

  it.each([
    ['2027-01-01T00:00:00Z', 'hiver'],
    ['2028-02-29T12:00:00Z', 'hiver'],
    ['2027-12-31T23:59:59Z', 'hiver'],
  ])("classe la date %s, au cœur de l'hiver à cheval sur deux années, dans « %s »", (date, saison) => {
    expect(saisonDe(new Date(date))).toBe(saison);
  });
});

describe('estDansPeriodeAnnuelle', () => {
  const UN_JOUR = { debut: { mois: 10, jour: 31 }, fin: { mois: 10, jour: 31 } };
  const SANS_CHEVAUCHEMENT = { debut: { mois: 3, jour: 20 }, fin: { mois: 6, jour: 20 } };
  const A_CHEVAL = { debut: { mois: 12, jour: 21 }, fin: { mois: 3, jour: 19 } };

  it.each([
    ['2027-10-31T00:00:00Z', true],
    ['2027-10-31T23:59:59Z', true],
    ['2027-10-30T23:59:59Z', false],
    ['2027-11-01T00:00:00Z', false],
    ['2027-06-15T12:00:00Z', false],
  ])("pour une période d'un seul jour, la date %s est dedans : %s", (date, attendu) => {
    expect(estDansPeriodeAnnuelle(new Date(date), UN_JOUR)).toBe(attendu);
  });

  it.each([
    ['2027-03-20T00:00:00Z', true],
    ['2027-06-20T23:59:59Z', true],
    ['2027-03-19T23:59:59Z', false],
    ['2027-06-21T00:00:00Z', false],
    ['2027-12-25T12:00:00Z', false],
  ])('pour une période dans une même année, la date %s est dedans : %s', (date, attendu) => {
    expect(estDansPeriodeAnnuelle(new Date(date), SANS_CHEVAUCHEMENT)).toBe(attendu);
  });

  it.each([
    ['2027-12-21T00:00:00Z', true],
    ['2028-03-19T23:59:59Z', true],
    ['2027-12-20T23:59:59Z', false],
    ['2028-03-20T00:00:00Z', false],
    ['2027-07-01T12:00:00Z', false],
  ])('pour une période à cheval sur deux années, la date %s est dedans : %s', (date, attendu) => {
    expect(estDansPeriodeAnnuelle(new Date(date), A_CHEVAL)).toBe(attendu);
  });
});

describe('anneeDeDebutDePeriode', () => {
  const UN_JOUR = { debut: { mois: 10, jour: 31 }, fin: { mois: 10, jour: 31 } };

  it.each([
    ['2027-03-20T00:00:00Z', 2027],
    ['2027-05-15T12:00:00Z', 2027],
    ['2027-06-20T23:59:59Z', 2027],
  ])("pour le printemps, la date %s appartient à l'occurrence de %i", (date, annee) => {
    expect(anneeDeDebutDePeriode(new Date(date), PERIODES_SAISONS.printemps)).toBe(annee);
  });

  it.each([
    ['2027-12-21T00:00:00Z', 2027],
    ['2027-12-31T23:59:59Z', 2027],
    ['2028-01-01T00:00:00Z', 2027],
    ['2028-02-29T12:00:00Z', 2027],
    ['2028-03-19T23:59:59Z', 2027],
  ])("pour l'hiver, la date %s appartient à l'hiver commencé en %i", (date, annee) => {
    expect(anneeDeDebutDePeriode(new Date(date), PERIODES_SAISONS.hiver)).toBe(annee);
  });

  it('distingue deux hivers consécutifs', () => {
    expect(anneeDeDebutDePeriode(new Date('2028-01-10T12:00:00Z'), PERIODES_SAISONS.hiver)).toBe(2027);
    expect(anneeDeDebutDePeriode(new Date('2028-12-25T12:00:00Z'), PERIODES_SAISONS.hiver)).toBe(2028);
  });

  it("pour une période d'un seul jour, l'occurrence est l'année de la date", () => {
    expect(anneeDeDebutDePeriode(new Date('2027-10-31T12:00:00Z'), UN_JOUR)).toBe(2027);
  });
});