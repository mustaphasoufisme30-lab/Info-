import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  ELEVE_STORAGE_KEY,
  buildStoredEleveFromDoc,
  clearEleveFromLocalStorage,
  compactSecretCode,
  formatEleveWelcome,
  generateUniqueSecretCode,
  loadEleveFromLocalStorage,
  normalizeSecretCode,
  saveEleveToLocalStorage,
} from './studentAuthLogic';

function createMemoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      map.set(k, v);
    },
    removeItem: (k: string) => {
      map.delete(k);
    },
  };
}

describe('Direct client-side student login helpers (students / CodeEleve)', () => {
  it('generates unique codes and regenerates automatically on duplicate collision', () => {
    const generated = generateUniqueSecretCode({
      prenom: 'Amir',
      classe: '1APIC',
      existingCodes: ['AMIR-1APIC-2764'],
      forcedFourDigitNumber: 2764,
    });
    assert.notEqual(normalizeSecretCode(generated), 'AMIR-1APIC-2764');
    assert.match(generated, /^AMIR-1APIC-\d{4,6}$/);
  });

  it('normalizes and compacts CodeEleve values consistently', () => {
    assert.equal(normalizeSecretCode(' amir-1apic-2764 '), 'AMIR-1APIC-2764');
    assert.equal(compactSecretCode(' amir - 1apic - 2764 '), 'AMIR1APIC2764');
  });

  it('builds StoredEleveSession from either CodeEleve or codeEleve fields', () => {
    const cap = buildStoredEleveFromDoc('stu-1', {
      Nom: 'Fadil',
      Prénom: 'ADAM',
      Classe: '6ème A',
      CodeEleve: 'adam-6a-1234',
    });
    assert.deepEqual(cap, {
      id: 'stu-1',
      Nom: 'Fadil',
      Prénom: 'ADAM',
      Classe: '6ème A',
      CodeEleve: 'ADAM-6A-1234',
      groupe: undefined,
      avatar: undefined,
    });

    const low = buildStoredEleveFromDoc('stu-2', {
      nom: 'EL AMIRI',
      prenom: 'AMIR',
      classe: '1APIC',
      groupe: 'Groupe A',
      avatar: 'garcon',
      codeEleve: 'AMIR-1APIC-2764',
    });
    assert.equal(low.Nom, 'EL AMIRI');
    assert.equal(low.Prénom, 'AMIR');
    assert.equal(low.Classe, '1APIC');
    assert.equal(low.CodeEleve, 'AMIR-1APIC-2764');
  });

  it('formats Bienvenue Nom Prénom - Classe greeting accurately', () => {
    assert.equal(
      formatEleveWelcome({ Nom: 'Fadil', Prénom: 'ADAM', Classe: '6ème A' }),
      'Bienvenue Fadil ADAM - 6ème A'
    );
    assert.equal(
      formatEleveWelcome({ nom: 'MAHFOUD', prenom: 'HIBA', classe: '2APIC' }),
      'Bienvenue MAHFOUD HIBA - 2APIC'
    );
  });

  it('saves, loads, and clears localStorage key "eleve"', () => {
    const storage = createMemoryStorage();
    const eleve = buildStoredEleveFromDoc('stu-9', {
      Nom: 'Fadil',
      Prénom: 'ADAM',
      Classe: '6ème A',
      CodeEleve: 'ADAM-6A-9999',
    });
    saveEleveToLocalStorage(eleve, storage);
    assert.equal(ELEVE_STORAGE_KEY, 'eleve');
    assert.deepEqual(loadEleveFromLocalStorage(storage), eleve);

    clearEleveFromLocalStorage(storage);
    assert.equal(loadEleveFromLocalStorage(storage), null);
  });
});
