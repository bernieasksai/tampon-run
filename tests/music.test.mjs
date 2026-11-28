import { test } from "node:test";
import assert from "node:assert/strict";
import { Chiptune } from "../docs/chiptune.js";
import { TRACKS } from "../docs/score.js";
import { ROUTES } from "../docs/campaign.js";
import { Sound } from "../docs/sound.js";

test("each route has a complete two-section score with playable note lengths", () => {
  assert.equal(TRACKS.length, ROUTES.length);
  for (const track of TRACKS) {
    assert.equal(track.bars.length, 16);
    assert.equal(track.kick.length, 16);
    assert.match(track.bass, /^[.0-4]{16}$/);
    assert.notDeepEqual(track.bars[0].lead, track.bars[8].lead);
    for (const bar of track.bars) {
      assert.equal(bar.lead.length, 16);
      for (const [step, note] of bar.lead.entries()) {
        if (!note) continue;
        assert.ok(note.pitch >= 48 && note.pitch <= 90);
        assert.ok(note.length >= 1 && step + note.length <= 16);
      }
    }
  }
});

test("audio-clock lookahead skips late notes and resumes at the first unheard sixteenth", () => {
  const player = Object.create(Chiptune.prototype);
  const calls = [];
  player.ctx = { currentTime: 0 };
  player.tickLength = 60 / (4 * TRACKS[0].bpm);
  player.origin = .025;
  player.step = 0;
  player.mix = { out: { gain: { cancelAndHoldAtTime() {}, linearRampToValueAtTime() {} }, disconnect() {} } };
  player.playStep = (track, index, when) => calls.push({ index, when });
  player.update(0, 0);
  player.update(0, 0);
  assert.deepEqual(calls.map(c => c.index), [0, 1]);
  player.ctx.currentTime = 1;
  player.update(0, 3);
  assert.deepEqual(calls.slice(2).map(c => c.index), [9, 10]);
  assert.ok(calls[2].when >= 1);
  player.ctx.currentTime = calls[2].when + .015;
  player.pause();
  assert.equal(player.step, 10);
  assert.equal(player.mix, null);
});

test("music and effects mute independently, the return leg opens on the bridge, and retries restart", () => {
  const sound = new Sound(false, true);
  const starts = [], played = [];
  let effects = 0;
  sound.ctx = { state: "running" };
  sound.score = { pause() {}, duck() {}, reset: bar => starts.push(bar), update: (night, heat) => played.push([night, heat]) };
  sound.tone = () => { effects++; };
  sound.setScene("outbound", 2);
  sound.music(1);
  sound.play("horn");
  assert.equal(effects, 0);
  sound.setMusic(false);
  sound.setEffects(true);
  sound.music(2);
  sound.play("horn");
  assert.ok(effects > 0);
  sound.setMusic(true);
  sound.setScene("paused", 2);
  sound.music(2);
  sound.setScene("outbound", 2);
  sound.music(3);
  sound.setScene("store", 2);
  sound.setScene("return", 2);
  sound.setScene("lost", 2);
  sound.setScene("outbound", 2);
  assert.deepEqual(played, [[2,1], [2,3]]);
  assert.deepEqual(starts, [0,8,0]);
});
