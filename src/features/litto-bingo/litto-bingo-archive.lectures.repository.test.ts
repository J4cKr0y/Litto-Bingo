// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { LocalStorageArchiveRepository } from './litto-bingo-archive.repository';
import { creerArchive } from './litto-bingo-test-utils';

describe('LocalStorageArchiveRepository : lectures datées', () => {
  afterEach(() => {
    localStorage.clear();
  });

  it('conserve les lectures de chaque archive, même avec une nouvelle instance', async () => {
    const archive = creerArchive({
      lectures: [{ livre: 'Dune', date: '2026-03-10T09:00:00.000Z', genre: 'roman' }],
    });

    await new LocalStorageArchiveRepository().ajouterArchive(archive);

    expect(await new LocalStorageArchiveRepository().listerArchives()).toEqual([archive]);
  });

  it("relit une archive créée avant l'ajout des lectures, sans en inventer", async () => {
    const ancienne = creerArchive(); // le fabricant ne produit pas de champ `lectures`
    localStorage.setItem('litto-bingo:archives', JSON.stringify([ancienne]));

    const [relue] = await new LocalStorageArchiveRepository().listerArchives();

    expect(relue).toEqual(ancienne);
    expect(relue).not.toHaveProperty('lectures');
  });
});