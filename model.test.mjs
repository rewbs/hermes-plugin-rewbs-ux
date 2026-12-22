import { test } from 'node:test'
import assert from 'node:assert/strict'
import { group, lifetime, nextExpiry, agentKey, sidebarDeviceKey, includesOwner, toggleOwner } from './src/model.mjs'
import { words } from './src/copy.mjs'

test('only personal chat sources move, and live prompts never expire', () => {
  const row = {source: 'gui', state: 'idle', lastActiveMs: 3}
  const cutoff = lifetime + 3
  for (const source of ['gui','acp','cli','tui','local','desktop']) assert.equal(group({...row, source}, cutoff-1), 'active')
  for (const source of ['telegram','cron','slack','']) assert.equal(group({...row, source, running:true}, cutoff), undefined)
  assert.equal(group(row, cutoff), 'earlier')
  const waiting = {...row, state:'needs-input', lastActiveMs:1}
  assert.equal(group(waiting, cutoff), 'active')
  for (const state of ['working','stalled','delegating']) assert.equal(group({...row, state, running:true}, cutoff), 'working')
  assert.equal(group({...row, state:'background', running:true}, cutoff-1), 'active')
  assert.equal(group({...row, state:'background', running:true}, cutoff, true), 'working')
  assert.equal(group({...row, state:'needs-input'}, cutoff, true), 'active')
  assert.equal(nextExpiry([row,waiting]), cutoff)
  assert.equal(nextExpiry([waiting]), Infinity)
})

test('select a whole device, exclude one agent, and reset', () => {
  const one = {connectionId:'remote',profile:'default'}
  const two = {...one,profile:'other'}
  const device = sidebarDeviceKey('remote')
  const members = new Map([[agentKey(one),'one'],[agentKey(two),'two']])
  const all = toggleOwner([],device,members,device)
  assert.equal(includesOwner(all,{...one,profile:'new'}),true)
  const selected = toggleOwner(all,device,members,agentKey(one))
  assert.equal(includesOwner(selected,one),false)
  assert.equal(includesOwner(selected,two),true)
  assert.equal(includesOwner(selected,{...two,connectionId:'local'}),false)
  assert.deepEqual(toggleOwner(selected,device,members,agentKey(two)),[])
  assert.equal(agentKey({...one,connectionId:null}), agentKey({...one,connectionId:'local'}))
})

test('all bundled languages have both sets of labels', () => {
  const locales = ['ar','en','fr','de','es','ru','ja','zh','zh-hant']
  for (const key of locales) {
    const copy = words(key)
    assert.ok(copy.noProject && copy.follow.group && copy.follow.pending && copy.active)
    if(key !== 'en') assert.notEqual(copy.follow.group,words('en').follow.group)
  }
})
