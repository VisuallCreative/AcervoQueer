import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addSearchHistoryEntry,
  createEmptyLibraryState,
  createListInLibrary,
  deleteListInLibrary,
  mergeLibraryStates,
  moveClipInCustomList,
  removeSearchHistoryEntry,
  renameListInLibrary,
  sanitizeLibraryState,
  setRatingInLibrary,
  toggleClipInCustomList,
  toggleIdInList,
} from './userLibrary';

test('toggleIdInList adds and removes IDs cleanly', () => {
  const added = toggleIdInList([], 'clip-1');
  assert.deepEqual(added, ['clip-1']);
  const added2 = toggleIdInList(added, 'clip-2');
  assert.deepEqual(added2, ['clip-2', 'clip-1']);
  const removed = toggleIdInList(added2, 'clip-1');
  assert.deepEqual(removed, ['clip-2']);
});

test('setRatingInLibrary clamps to 0-10 and deletes on null', () => {
  const base = createEmptyLibraryState();
  const rated = setRatingInLibrary(base, 'clip-1', 12, 100);
  assert.equal(rated.ratings['clip-1'], 10);
  const ratedZero = setRatingInLibrary(rated, 'clip-2', -3, 200);
  assert.equal(ratedZero.ratings['clip-2'], 0);
  const cleared = setRatingInLibrary(ratedZero, 'clip-1', null, 300);
  assert.equal('clip-1' in cleared.ratings, false);
});

test('custom list lifecycle: create, add, reorder, rename, delete', () => {
  const base = createEmptyLibraryState();
  const { state: s1, createdId } = createListInLibrary(base, 'Favoritos de Verão', 'Pra ver junto', 1000);
  assert.ok(createdId);
  assert.equal(s1.customLists.length, 1);

  const s2 = toggleClipInCustomList(s1, createdId!, 'clip-a', 1001);
  const s3 = toggleClipInCustomList(s2, createdId!, 'clip-b', 1002);
  assert.deepEqual(s3.customLists[0].clipIds, ['clip-b', 'clip-a']);

  const s4 = moveClipInCustomList(s3, createdId!, 'clip-b', 'down', 1003);
  assert.deepEqual(s4.customLists[0].clipIds, ['clip-a', 'clip-b']);

  const s5 = renameListInLibrary(s4, createdId!, 'Clássicos Queer', 'Atualizado', 1004);
  assert.equal(s5.customLists[0].name, 'Clássicos Queer');

  const s6 = deleteListInLibrary(s5, createdId!, 1005);
  assert.equal(s6.customLists.length, 0);
});

test('search history deduplicates case-insensitively and removes entries', () => {
  let history = addSearchHistoryEntry([], 'Heartstopper', 100);
  history = addSearchHistoryEntry(history, 'Moonlight', 200);
  history = addSearchHistoryEntry(history, 'heartstopper', 300);
  assert.equal(history.length, 2);
  assert.equal(history[0].query, 'heartstopper');

  history = removeSearchHistoryEntry(history, 'MOONLIGHT');
  assert.equal(history.length, 1);
});

test('mergeLibraryStates combines local and remote lists and honors newer timestamp', () => {
  const local = sanitizeLibraryState({
    favorites: ['a'],
    watched: ['b'],
    ratings: { a: 8, b: 6 },
    searchHistory: [{ query: 'drama', searchedAt: 500 }],
    updatedAtMs: 1000,
  });
  const remote = sanitizeLibraryState({
    favorites: ['c'],
    watched: ['b'],
    ratings: { b: 9 },
    searchHistory: [{ query: 'romance', searchedAt: 600 }],
    updatedAtMs: 2000,
  });
  const merged = mergeLibraryStates(local, remote);
  assert.deepEqual(merged.favorites, ['c', 'a']);
  assert.equal(merged.ratings.a, 8);
  assert.equal(merged.ratings.b, 9);
  assert.equal(merged.searchHistory[0].query, 'romance');
});
