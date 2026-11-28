import { describe, expect, it } from 'vitest';
import { DrillRun, LessonRun } from '../../src/engine/lesson';

/** Types every character of `text` correctly, one per `gap` ms starting at `start`. */
function typeAll(run: DrillRun, text: string, start = 0, gap = 100): number {
  let t = start;
  for (const ch of text) {
    run.handle(ch, t);
    t += gap;
  }
  return t;
}

describe('DrillRun', () => {
  it('moves forward on a right key and finishes after the last one', () => {
    const run = new DrillRun('fj');
    expect(run.expected).toBe('f');
    expect(run.handle('f', 100)).toEqual({
      type: 'correct',
      index: 0,
      clean: true,
      finished: false,
    });
    expect(run.expected).toBe('j');
    expect(run.handle('j', 200)).toEqual({
      type: 'correct',
      index: 1,
      clean: true,
      finished: true,
    });
    expect(run.finished).toBe(true);
    expect(run.expected).toBeNull();
    expect(run.handle('f', 300)).toEqual({ type: 'ignored' });
  });

  it('AC-M1.2: a wrong key does not move the cursor', () => {
    const run = new DrillRun('fj');
    expect(run.handle('x', 100)).toEqual({
      type: 'wrong',
      index: 0,
      expected: 'f',
      capsLock: false,
    });
    expect(run.index).toBe(0);
    expect(run.expected).toBe('f');
  });

  it('AC-M1.2: a position is dirty exactly once, however many wrong keys are pressed', () => {
    const run = new DrillRun('fj');
    for (const key of ['x', 'y', 'z', 'x', 'q']) run.handle(key, 100);
    expect(run.dirty).toBe(1);
    expect(run.clean).toBe(0);
    expect(run.wrongKeystrokes).toBe(5);

    const done = run.handle('f', 200);
    expect(done).toMatchObject({ type: 'correct', clean: false });
    // Typing it right afterwards does not add a second dirty or a clean.
    expect(run.dirty).toBe(1);
    expect(run.clean).toBe(0);

    run.handle('j', 300);
    expect(run.clean).toBe(1);
    expect(run.dirty).toBe(1);
  });

  it('records the key statistics: an error for the dirty character, none timing for it', () => {
    const run = new DrillRun('fjf');
    run.begin(0);
    run.handle('f', 500); // clean, 500 ms after the text appeared
    run.handle('k', 700); // wrong
    run.handle('j', 900); // dirty
    run.handle('f', 1100); // clean, 200 ms after the previous key
    expect(run.keyStats.f).toEqual({ n: 2, err: 0, ms: 700, msN: 2 });
    expect(run.keyStats.j).toEqual({ n: 1, err: 1, ms: 0, msN: 0 });
  });

  it('does not time the first character when begin() was never called', () => {
    const run = new DrillRun('ab');
    run.handle('a', 5000);
    run.handle('b', 5200);
    expect(run.keyStats.a).toEqual({ n: 1, err: 0, ms: 0, msN: 0 });
    expect(run.keyStats.b).toEqual({ n: 1, err: 0, ms: 200, msN: 1 });
  });

  it('types the space bar like any other character', () => {
    const run = new DrillRun('a b');
    run.handle('a', 0);
    expect(run.expected).toBe(' ');
    expect(run.handle(' ', 100)).toMatchObject({ type: 'correct', index: 1 });
    expect(run.keyStats[' ']?.n).toBe(1);
  });

  it('is case sensitive', () => {
    const run = new DrillRun('Ab');
    expect(run.handle('a', 0)).toMatchObject({ type: 'wrong', expected: 'A' });
    expect(run.handle('A', 100)).toMatchObject({ type: 'correct' });
  });

  it('measures active time from the first key to the last right key', () => {
    const run = new DrillRun('abc');
    run.handle('a', 1000);
    run.handle('b', 1500);
    run.handle('c', 3000);
    expect(run.activeMs).toBe(2000);
    expect(new DrillRun('abc').activeMs).toBe(0);
  });

  it('refuses an empty text', () => {
    expect(() => new DrillRun('')).toThrow();
  });
});

describe('AC-M1.5: Caps Lock is a hint, not a storm of errors', () => {
  it('counts at most one wrong keystroke per second while Caps Lock explains the mistake', () => {
    const run = new DrillRun('fj');
    for (let t = 0; t < 1000; t += 100) {
      expect(run.handle('F', t, true)).toMatchObject({ type: 'wrong', capsLock: true });
    }
    expect(run.wrongKeystrokes).toBe(1);
    run.handle('F', 1000, true);
    expect(run.wrongKeystrokes).toBe(2);
    // The position was dirty once from the first mistake and stays that way.
    expect(run.dirty).toBe(1);
  });

  it('does not treat a different letter as a Caps Lock slip, nor a capital without Caps Lock', () => {
    const run = new DrillRun('fj');
    expect(run.handle('G', 0, true)).toMatchObject({ capsLock: false });
    expect(run.handle('F', 100, false)).toMatchObject({ capsLock: false });
    expect(run.wrongKeystrokes).toBe(2);
  });

  it('lets the player carry on as soon as they type the right letter', () => {
    const run = new DrillRun('fj');
    run.handle('F', 0, true);
    expect(run.handle('f', 100, false)).toMatchObject({ type: 'correct' });
  });
});

describe('LessonRun', () => {
  it('waits between drills until advance() is called, ignoring keys meanwhile', () => {
    const lesson = new LessonRun(['ab', 'cd']);
    lesson.begin(0);
    lesson.handle('a', 10);
    expect(lesson.handle('b', 20)).toMatchObject({ type: 'correct', drillFinished: true });
    expect(lesson.betweenDrills).toBe(true);
    expect(lesson.handle('c', 30)).toEqual({ type: 'ignored' });
    lesson.advance(1000);
    expect(lesson.drillIndex).toBe(1);
    expect(lesson.betweenDrills).toBe(false);
    expect(lesson.drill.expected).toBe('c');
  });

  it('reports the end of the lesson on the last character of the last drill', () => {
    const lesson = new LessonRun(['a', 'b']);
    lesson.handle('a', 0);
    lesson.advance(500);
    expect(lesson.handle('b', 600)).toMatchObject({ type: 'correct', lessonFinished: true });
    expect(lesson.finished).toBe(true);
    expect(lesson.handle('x', 700)).toEqual({ type: 'ignored' });
  });

  it('adds up clean and dirty characters over all drills', () => {
    const lesson = new LessonRun(['abc', 'def']);
    lesson.handle('a', 0);
    lesson.handle('x', 10);
    lesson.handle('b', 20);
    lesson.handle('c', 30);
    lesson.advance(100);
    typeAll(lesson.drill, 'def', 200);
    const r = lesson.result();
    expect(r.clean).toBe(5);
    expect(r.dirty).toBe(1);
    expect(r.finished).toBe(true);
    expect(r.score).toBe(25);
    expect(r.worstKeys).toEqual(['b']);
  });

  /** Three drills of ten characters, with the given number of mistakes in total. */
  function lessonWithMistakes(mistakes: number): ReturnType<LessonRun['result']> {
    const lesson = new LessonRun(['abcdefghij', 'abcdefghij', 'abcdefghij']);
    let t = 0;
    let left = mistakes;
    for (let d = 0; d < 3; d++) {
      for (const ch of 'abcdefghij') {
        if (left > 0) {
          lesson.handle('#', t++);
          left -= 1;
        }
        lesson.handle(ch, t++);
      }
      if (lesson.betweenDrills) lesson.advance(t++);
    }
    return lesson.result();
  }

  it('AC-M1.3: exactly 90% passes, one mistake more does not', () => {
    const pass = lessonWithMistakes(3); // 27 of 30
    expect(pass.accuracy).toBe(0.9);
    expect(pass.passed).toBe(true);
    expect(pass.stars).toBe(1);

    const fail = lessonWithMistakes(4); // 26 of 30
    expect(fail.passed).toBe(false);
    expect(fail.stars).toBe(0);
    expect(fail.finished).toBe(true);
  });

  it('gives 2 and 3 stars for 95% and 98%: 30 characters, so 1 mistake is 96.7%', () => {
    expect(lessonWithMistakes(0).stars).toBe(3);
    expect(lessonWithMistakes(1).stars).toBe(2);
    expect(lessonWithMistakes(2).stars).toBe(1); // 93.3%
  });

  it('is not passed, and has no stars, until every drill is finished', () => {
    const lesson = new LessonRun(['ab', 'cd']);
    lesson.handle('a', 0);
    lesson.handle('b', 10);
    const r = lesson.result();
    expect(r.finished).toBe(false);
    expect(r.passed).toBe(false);
    expect(r.stars).toBe(0);
    expect(r.drillsFinished).toBe(1);
  });

  it('computes words per minute from the typing time of all drills', () => {
    const text = 'a'.repeat(61);
    const lesson = new LessonRun([text]);
    lesson.handle('a', 0);
    for (let i = 1; i < 61; i++) lesson.handle('a', i * 1000);
    // 61 keystrokes in 60 seconds: 12.2 words per minute.
    expect(lesson.result().wpm).toBeCloseTo(12.2, 5);
  });

  it('refuses a lesson without drills', () => {
    expect(() => new LessonRun([])).toThrow();
  });
});
