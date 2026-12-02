import { describe, it, expect } from 'vitest';
import { emptyArcade, migrateArcade, recordRound, questsFor, ensureQuests, questEvent, claimQuest, QUESTS, QUEST_COINS, QUEST_BONUS, buy, SHOP, levelUnlockedArcade } from '../src/arcade/meta.js';
import { emptySave, migrate, unlocked } from '../src/logic/progress.js';
import { stickersEarned } from '../src/logic/activities.js';

describe('arcade rewards', () => {
  it('pays 10 coins per new star plus 5 for a first clear, and a little for replays', () => {
    let a = emptyArcade();
    let r = recordRound(a, { game: 'match', level: 1, stars: 2, score: 2500 });
    expect(r.coins).toBe(25);
    a = r.arcade;
    r = recordRound(a, { game: 'match', level: 1, stars: 3, score: 4000 });
    expect(r.coins).toBe(10);
    expect(r.newBest).toBe(true);
    r = recordRound(r.arcade, { game: 'match', level: 1, stars: 1, score: 100 });
    expect(r.coins).toBe(2);
    expect(r.arcade.games.match.levels[1]).toBe(3);
    expect(recordRound(r.arcade, { game: 'match', level: 2, stars: 0, score: 10 }).coins).toBe(1);
  });
  it('unlocks the next level only after a clear', () => {
    let a = emptyArcade();
    expect(levelUnlockedArcade(a, 'orbit', 2)).toBe(false);
    a = recordRound(a, { game: 'orbit', level: 1, stars: 0 }).arcade;
    expect(levelUnlockedArcade(a, 'orbit', 2)).toBe(false);
    a = recordRound(a, { game: 'orbit', level: 1, stars: 1 }).arcade;
    expect(levelUnlockedArcade(a, 'orbit', 2)).toBe(true);
  });
  it('Germ Defender pays per wave, capped', () => {
    const r = recordRound(emptyArcade(), { game: 'germs', stars: 2, score: 900, wave: 7 });
    expect(r.coins).toBe(21 + 20);
    expect(recordRound(emptyArcade(), { game: 'germs', stars: 0, score: 9, wave: 30 }).coins).toBe(45);
  });
});

describe('daily quests', () => {
  it('three different quests a day, stable all day', () => {
    for (const day of ['2026-12-01', '2026-12-02', '2027-03-15']) {
      const q = questsFor(day);
      expect(q).toHaveLength(3);
      expect(new Set(q.map((x) => x.split('-')[0])).size).toBe(3);
      expect(questsFor(day)).toEqual(q);
    }
  });
  it('progress, claim once, bonus when all three are claimed; a new day resets without penalty', () => {
    const day = '2026-12-02';
    let a = ensureQuests(emptyArcade(), day);
    for (const q of a.quests.list) {
      const Q = QUESTS[q.id];
      a = questEvent(a, day, Q.event, Q.target).arcade;
    }
    expect(a.quests.list.every((q) => q.progress >= QUESTS[q.id].target)).toBe(true);
    let total = 0;
    for (const q of a.quests.list) {
      const r = claimQuest(a, q.id);
      total += r.coins;
      a = r.arcade;
      expect(claimQuest(a, q.id).coins).toBe(0);
    }
    expect(total).toBe(QUEST_COINS * 3 + QUEST_BONUS);
    const next = ensureQuests(a, '2026-12-03');
    expect(next.quests.list.every((q) => q.progress === 0 && !q.claimed)).toBe(true);
    expect(next.coins).toBe(a.coins);
  });
});

describe('Lab Shop', () => {
  it('buys with coins only, once, and the item unlocks in My Lab', () => {
    let a = { ...emptyArcade(), coins: 100 };
    expect(buy(a, 'dino').ok).toBe(false);
    const r = buy(a, 'coat-ruby');
    expect(r.ok).toBe(true);
    expect(r.arcade.coins).toBe(40);
    expect(buy(r.arcade, 'coat-ruby').ok).toBe(false);
    const save = { ...emptySave(), arcade: r.arcade };
    expect(unlocked(save, 'coat', 'coat-ruby')).toBe(true);
    expect(unlocked(save, 'coat', 'coat-neon')).toBe(false);
    expect(SHOP.every((s) => s.price > 0)).toBe(true);
  });
  it('save data keeps arcade progress and drops nonsense', () => {
    const s = migrate({ version: 2, arcade: { coins: 55, owned: ['dino', 'free-money'], games: { match: { levels: { 1: 3, 99: 3, 2: 7 } } }, reminder: 30 } });
    expect(s.arcade.coins).toBe(55);
    expect(s.arcade.owned).toEqual(['dino']);
    expect(s.arcade.games.match.levels).toEqual({ 1: 3 });
    expect(s.arcade.reminder).toBe(30);
    expect(migrateArcade(null)).toEqual(emptyArcade());
  });
  it('arcade stickers come from clearing whole games', () => {
    const s = { ...emptySave(), arcade: emptyArcade() };
    for (let n = 1; n <= 15; n++) s.arcade.games.circuit.levels[n] = 1;
    s.arcade.games.germs.stars = 3;
    expect(stickersEarned(s)).toEqual(expect.arrayContaining(['arcade-circuit', 'arcade-germs']));
    expect(stickersEarned(s)).not.toContain('arcade-match');
  });
});
