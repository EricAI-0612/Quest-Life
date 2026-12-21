import test from 'node:test'
import assert from 'node:assert/strict'
import {
  DEFAULT_DATA,
  addQuest,
  editQuest,
  getLevelProgress,
  getReward,
  parseSavedData,
  removeQuest,
  stringifySavedData,
  toggleQuestCompletion,
} from './quest.ts'

const draft = {
  title: '测试冒险',
  description: '用于验证任务流程',
  category: '学习',
  difficulty: '困难',
  dueDate: '2026-12-31',
}

test('创建、修改和删除任务不会破坏其他任务', () => {
  const created = addQuest(DEFAULT_DATA, draft, 'test-quest', '2026-12-21T10:00:00.000Z')
  assert.equal(created.quests.length, DEFAULT_DATA.quests.length + 1)
  assert.equal(created.quests[0].title, '测试冒险')
  assert.equal(created.quests[0].status, 'active')

  const edited = editQuest(created, 'test-quest', { ...draft, title: '更新后的冒险', difficulty: '普通' })
  assert.equal(edited.quests[0].title, '更新后的冒险')
  assert.equal(edited.quests[0].difficulty, '普通')

  const removed = removeQuest(edited, 'test-quest')
  assert.equal(removed.quests.length, DEFAULT_DATA.quests.length)
  assert.equal(removed.quests.some((quest) => quest.id === 'test-quest'), false)
})

test('完成困难任务奖励 50 XP 和 25 金币，取消完成会准确扣回', () => {
  const added = addQuest(DEFAULT_DATA, draft, 'reward-test', '2026-12-21T10:00:00.000Z')
  const completed = toggleQuestCompletion(added, 'reward-test', '2026-12-21T11:00:00.000Z')
  assert.equal(completed.totalXp, 50)
  assert.equal(completed.coins, 25)
  assert.equal(completed.quests[0].status, 'completed')
  assert.deepEqual(completed.quests[0].reward, { xp: 50, coins: 25 })

  const reopened = toggleQuestCompletion(completed, 'reward-test')
  assert.equal(reopened.totalXp, 0)
  assert.equal(reopened.coins, 0)
  assert.equal(reopened.quests[0].status, 'active')
  assert.equal(reopened.quests[0].reward, null)
})

test('奖励按简单、普通、困难固定计算', () => {
  assert.deepEqual(getReward('简单'), { xp: 10, coins: 5 })
  assert.deepEqual(getReward('普通'), { xp: 25, coins: 12 })
  assert.deepEqual(getReward('困难'), { xp: 50, coins: 25 })
})

test('修改已完成任务难度不会重写已发放奖励；删除已完成任务也不扣回奖励', () => {
  const added = addQuest(DEFAULT_DATA, draft, 'snapshot-test', '2026-12-21T10:00:00.000Z')
  const completed = toggleQuestCompletion(added, 'snapshot-test')
  const edited = editQuest(completed, 'snapshot-test', { ...draft, difficulty: '简单' })
  assert.deepEqual(edited.quests[0].reward, { xp: 50, coins: 25 })
  assert.equal(edited.totalXp, 50)
  const removed = removeQuest(edited, 'snapshot-test')
  assert.equal(removed.totalXp, 50)
  assert.equal(removed.coins, 25)
  assert.deepEqual(parseSavedData(JSON.stringify(removed)), removed)
})

test('XP 等级边界按 PRD 公式计算', () => {
  assert.deepEqual(getLevelProgress(0), { level: 1, xpIntoLevel: 0, xpNeeded: 100 })
  assert.deepEqual(getLevelProgress(99), { level: 1, xpIntoLevel: 99, xpNeeded: 100 })
  assert.deepEqual(getLevelProgress(100), { level: 2, xpIntoLevel: 0, xpNeeded: 200 })
  assert.deepEqual(getLevelProgress(299), { level: 2, xpIntoLevel: 199, xpNeeded: 200 })
  assert.deepEqual(getLevelProgress(300), { level: 3, xpIntoLevel: 0, xpNeeded: 300 })
  assert.deepEqual(getLevelProgress(599), { level: 3, xpIntoLevel: 299, xpNeeded: 300 })
  assert.deepEqual(getLevelProgress(600), { level: 4, xpIntoLevel: 0, xpNeeded: 400 })
})

test('完成奖励只保留一笔；取消完成并再次完成不会累积多份奖励', () => {
  const created = addQuest(DEFAULT_DATA, draft, 'once-only')
  const completed = toggleQuestCompletion(created, 'once-only', '2026-12-21T11:00:00.000Z')
  const completedAgain = toggleQuestCompletion(completed, 'once-only', '2026-12-21T11:01:00.000Z')
  assert.equal(completedAgain.totalXp, 0)
  assert.equal(completedAgain.coins, 0)
  assert.equal(completedAgain.rewardLedger.length, 0)
  const reCompleted = toggleQuestCompletion(completedAgain, 'once-only', '2026-12-21T11:02:00.000Z')
  assert.equal(reCompleted.totalXp, 50)
  assert.equal(reCompleted.coins, 25)
  assert.equal(reCompleted.rewardLedger.length, 1)

  const staleActive = { ...created, rewardLedger: [{ id: 'stale-award', questId: 'once-only', reward: { xp: 50, coins: 25 }, awardedAt: '2026-12-21T11:00:00.000Z' }] }
  assert.equal(toggleQuestCompletion(staleActive, 'once-only'), staleActive)
})

test('有效存档可往返读取；XP 总数不一致时拒绝', () => {
  const completed = toggleQuestCompletion(addQuest(DEFAULT_DATA, draft, 'save-test'), 'save-test')
  assert.deepEqual(parseSavedData(JSON.stringify(completed)), completed)
  assert.deepEqual(parseSavedData(stringifySavedData(completed)), completed)
  assert.throws(() => parseSavedData(JSON.stringify({ ...completed, totalXp: 0 })), /总数与任务奖励不一致/)
})
