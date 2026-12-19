import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { Student } from '../types';
import {
  GAME_CATEGORIES,
  GAME_CHALLENGES,
  GAME_LEVELS,
  GAMES_PATH,
  computeGamesSessionSummary,
  filterChallengesByCategoryAndLevel,
  getGamesPath,
  isGamesRoute,
  resolveConnectedStudent,
  shouldSignOutOnNavigation,
} from './gamesSessionLogic';

const sampleStudents: Student[] = [
  {
    id: 'st-doc-1',
    firebaseUid: 'uid-real-abc12345',
    nom: 'El Amrani',
    prenom: 'Salma',
    classe: '2APIC',
    groupe: 'Groupe A',
    avatar: 'fille',
    points: 180,
    badges: [],
    derniereActivite: '2026-12-01T10:00:00.000Z',
  },
  {
    id: 'st-legacy-2',
    firebaseUid: 'st-legacy-2',
    nom: 'Bennani',
    prenom: 'Youssef',
    classe: '1APIC',
    groupe: 'Groupe B',
    avatar: 'garcon',
    points: 95,
    badges: [],
    derniereActivite: '2026-12-01T11:00:00.000Z',
  },
];

describe('gamesSessionLogic routes', () => {
  it('exposes /jeux path and matches valid routes', () => {
    assert.equal(getGamesPath(), GAMES_PATH);
    assert.equal(isGamesRoute('/jeux'), true);
    assert.equal(isGamesRoute('/jeux/'), true);
    assert.equal(isGamesRoute('/JEUX-DEFIS'), true);
    assert.equal(isGamesRoute('/contact'), false);
    assert.equal(isGamesRoute('/'), false);
  });
});

describe('GAME_CATEGORIES exact order and level coverage', () => {
  it('lists the exact 8 requested categories in order', () => {
    assert.deepEqual(
      GAME_CATEGORIES.map((c) => c.title),
      [
        'Culture informatique',
        'Défis HTML/CSS',
        'Défis Scratch',
        'Défis Python',
        'Défis Excel',
        'Robotique',
        'Cybersécurité',
        'Logique et algorithmes',
      ]
    );
    assert.deepEqual(
      GAME_CATEGORIES.map((c) => c.order),
      [1, 2, 3, 4, 5, 6, 7, 8]
    );
  });

  it('provides adapted activities for every category and every level (1APIC, 2APIC, 3APIC)', () => {
    for (const cat of GAME_CATEGORIES) {
      for (const level of GAME_LEVELS) {
        const items = filterChallengesByCategoryAndLevel({ category: cat.id, level });
        assert.ok(
          items.length >= 2,
          `Expected at least 2 challenges for ${cat.title} (${level}), got ${items.length}`
        );
        for (const item of items) {
          assert.equal(item.category, cat.id);
          assert.equal(item.level, level);
          assert.ok(item.options.length >= 4);
          assert.ok(item.correctIndex >= 0 && item.correctIndex < item.options.length);
        }
      }
    }
  });
});

describe('resolveConnectedStudent', () => {
  it('matches student automatically by real Firebase Auth UID first', () => {
    const res = resolveConnectedStudent({
      authUid: 'uid-real-abc12345',
      cookieStudentId: 'st-legacy-2',
      students: sampleStudents,
    });
    assert.equal(res.source, 'firebase_uid');
    assert.equal(res.student?.id, 'st-doc-1');
    assert.equal(res.student?.points, 180);
    assert.equal(res.matchedAuthUid, 'uid-real-abc12345');
  });

  it('does not treat a legacy doc-ID firebaseUid as a real Firebase Auth UID', () => {
    const res = resolveConnectedStudent({
      authUid: 'st-legacy-2',
      cookieStudentId: null,
      students: sampleStudents,
    });
    assert.equal(res.source, 'none');
    assert.equal(res.student, null);
  });

  it('falls back to the existing student session cookie when no real Auth UID matches', () => {
    const res = resolveConnectedStudent({
      authUid: null,
      cookieStudentId: 'st-legacy-2',
      students: sampleStudents,
    });
    assert.equal(res.source, 'session_cookie');
    assert.equal(res.student?.id, 'st-legacy-2');
    assert.equal(res.student?.points, 95);
  });

  it('returns null when neither UID nor session cookie identifies a student', () => {
    const res = resolveConnectedStudent({
      authUid: null,
      cookieStudentId: 'unknown-id',
      students: sampleStudents,
    });
    assert.equal(res.source, 'none');
    assert.equal(res.student, null);
  });
});

describe('navigation safety policy', () => {
  it('never signs out on internal navigation (accueil, jeux, profil, etc.)', () => {
    assert.equal(
      shouldSignOutOnNavigation({ targetTab: 'accueil', isExplicitLogout: false }),
      false
    );
    assert.equal(
      shouldSignOutOnNavigation({ targetTab: 'jeux', isExplicitLogout: false }),
      false
    );
    assert.equal(
      shouldSignOutOnNavigation({ targetTab: 'profil', isExplicitLogout: false }),
      false
    );
  });

  it('signs out only when the user explicitly clicks logout', () => {
    assert.equal(
      shouldSignOutOnNavigation({ targetTab: 'accueil', isExplicitLogout: true }),
      true
    );
  });
});

describe('computeGamesSessionSummary', () => {
  it('computes answered count, correct count, and accuracy percent without mutating XP', () => {
    const first = GAME_CHALLENGES[0];
    const second = GAME_CHALLENGES[1];
    const wrongIdx = (second.correctIndex + 1) % second.options.length;
    const summary = computeGamesSessionSummary({
      [first.id]: first.correctIndex,
      [second.id]: wrongIdx,
    });
    assert.equal(summary.answeredCount, 2);
    assert.equal(summary.correctCount, 1);
    assert.equal(summary.accuracyPercent, 50);
    assert.equal(summary.totalQuestions, GAME_CHALLENGES.length);
  });

  it('returns zero accuracy when no question has been answered', () => {
    const summary = computeGamesSessionSummary({});
    assert.equal(summary.answeredCount, 0);
    assert.equal(summary.correctCount, 0);
    assert.equal(summary.accuracyPercent, 0);
  });
});
