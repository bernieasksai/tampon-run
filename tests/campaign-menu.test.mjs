import test from "node:test";
import assert from "node:assert/strict";
import { PROFILE_KEY, LEGACY_PROFILE_KEY, readProfile, startCampaign, updateProfile, completeRoute } from "../docs/campaign.js";

function memoryStorage() {
  const values = new Map();
  return {
    getItem: key => values.get(key) ?? null,
    setItem: (key,value) => values.set(key,String(value))
  };
}

test("visiting the title creates no save and starting the first night creates one immediately", async () => {
  const storage = memoryStorage();
  const empty = readProfile(storage);
  assert.equal(empty.campaignId,null);
  assert.equal(storage.getItem(PROFILE_KEY),null);
  const first = await updateProfile(storage,empty,startCampaign);
  assert.equal(first.persisted,true);
  assert.ok(first.profile.campaignId);
  assert.deepEqual(readProfile(storage),first.profile);
  assert.deepEqual([first.profile.selected,first.profile.cleared,first.profile.bank,first.profile.parts],[0,0,0,[]]);
});

test("Continue can read existing garages, including a saved first night with zero cash", () => {
  const storage = memoryStorage();
  for (const cleared of [0,1,2,3]) {
    const selected = Math.min(2,cleared);
    const bank = cleared * 750;
    const parts = cleared ? ["armor"] : [];
    storage.setItem(LEGACY_PROFILE_KEY,JSON.stringify({version:1,cleared,selected,bank,parts}));
    const profile = readProfile(storage);
    assert.ok(profile.campaignId);
    assert.deepEqual([profile.cleared,profile.selected,profile.bank,profile.parts],[cleared,selected,bank,parts]);
    assert.equal(storage.getItem(PROFILE_KEY),null);
  }
});

test("a confirmed new game replaces the garage while retaining best score and audio preferences", async () => {
  const storage = memoryStorage();
  const old = {version:1,cleared:3,selected:1,bank:4250,parts:["bumper","armor"]};
  storage.setItem(LEGACY_PROFILE_KEY,JSON.stringify(old));
  const prefs = {"midnight-tamponrun-best":"8300","midnight-tamponrun-music":"off","midnight-tamponrun-sfx":"on"};
  for (const [key,value] of Object.entries(prefs)) storage.setItem(key,value);
  const previous = readProfile(storage);
  const {profile} = await updateProfile(storage,previous,startCampaign);
  assert.notEqual(profile.campaignId,previous.campaignId);
  assert.deepEqual([profile.selected,profile.cleared,profile.bank,profile.parts],[0,0,0,[]]);
  for (const [key,value] of Object.entries(prefs)) assert.equal(storage.getItem(key),value);
  storage.setItem(LEGACY_PROFILE_KEY, JSON.stringify({...old,bank:9999}));
  assert.deepEqual(readProfile(storage),profile);
});

test("a run or reset request from an older campaign cannot change the replacement save", async () => {
  const storage = memoryStorage();
  const first = (await updateProfile(storage,readProfile(storage),startCampaign)).profile;
  const next = (await updateProfile(storage,first,startCampaign)).profile;
  for (const staleAction of [p => completeRoute(p,2,2300),p => { p.bank+=1000; },startCampaign]) {
    const stale = await updateProfile(storage,first,staleAction);
    assert.equal(stale.replaced,true);
    assert.deepEqual(stale.profile,next);
    assert.deepEqual(readProfile(storage),next);
  }
  await updateProfile(storage,next,p => completeRoute(p,0,1201));
  assert.equal(readProfile(storage).selected,1);
});

test("invalid storage has no Continue and an in-memory campaign can resume during the session", async () => {
  const storage = memoryStorage();
  for (const raw of ["broken","null",'{"version":12}']) {
    storage.setItem(PROFILE_KEY,raw);
    assert.equal(readProfile(storage).campaignId,null);
  }
  const {profile,persisted} = await updateProfile(undefined,readProfile(undefined),startCampaign);
  assert.equal(persisted,false);
  const next = await updateProfile(undefined,profile,p => completeRoute(p,0,1201));
  assert.equal(next.profile.campaignId,profile.campaignId);
  assert.equal(readProfile(undefined,next.profile).bank,1201);
});
