export const CATEGORIES = ['工作', '个人', '健康', '学习', '其他'] as const
export const DIFFICULTIES = ['简单', '普通', '困难'] as const

export type Category = (typeof CATEGORIES)[number]
export type Difficulty = (typeof DIFFICULTIES)[number]
export type Reward = { xp: number; coins: number }
export type RewardEvent = { id: string; questId: string; reward: Reward; awardedAt: string }

export type Quest = {
  id: string
  title: string
  description: string
  category: Category
  difficulty: Difficulty
  dueDate: string | null
  createdAt: string
  status: 'active' | 'completed'
  completedAt: string | null
  reward: Reward | null
}

export type QuestLifeData = {
  format: 'questlife-save'
  schemaVersion: 1
  totalXp: number
  coins: number
  quests: Quest[]
  rewardLedger: RewardEvent[]
}

export type QuestDraft = Pick<Quest, 'title' | 'description' | 'category' | 'difficulty' | 'dueDate'>

export const STORAGE_KEY = 'questlife.save.v1'

export const REWARDS: Record<Difficulty, Reward> = {
  简单: { xp: 10, coins: 5 },
  普通: { xp: 25, coins: 12 },
  困难: { xp: 50, coins: 25 },
}

export const DEFAULT_DATA: QuestLifeData = {
  format: 'questlife-save',
  schemaVersion: 1,
  totalXp: 0,
  coins: 0,
  rewardLedger: [],
  quests: [
    { id: 'quest-reading', title: '读完《原子习惯》第三章', description: '', category: '学习', difficulty: '简单', dueDate: null, createdAt: '2026-12-21T09:00:00.000Z', status: 'active', completedAt: null, reward: null },
    { id: 'quest-run', title: '完成晨间 30 分钟跑步', description: '', category: '健康', difficulty: '普通', dueDate: null, createdAt: '2026-12-21T09:05:00.000Z', status: 'active', completedAt: null, reward: null },
    { id: 'quest-plan', title: '整理本周的项目计划', description: '', category: '工作', difficulty: '普通', dueDate: null, createdAt: '2026-12-21T09:10:00.000Z', status: 'active', completedAt: null, reward: null },
  ],
}

export function getReward(difficulty: Difficulty): Reward {
  return REWARDS[difficulty]
}

export function getLevelProgress(totalXp: number) {
  let level = 1
  let xpIntoLevel = Math.max(0, totalXp)
  while (xpIntoLevel >= level * 100) {
    xpIntoLevel -= level * 100
    level += 1
  }
  return { level, xpIntoLevel, xpNeeded: level * 100 }
}

export function createQuestId() {
  return globalThis.crypto?.randomUUID?.() ?? `quest-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
}

export function addQuest(data: QuestLifeData, draft: QuestDraft, id = createQuestId(), createdAt = new Date().toISOString()): QuestLifeData {
  const quest: Quest = { ...draft, id, createdAt, status: 'active', completedAt: null, reward: null }
  return { ...data, quests: [quest, ...data.quests] }
}

export function editQuest(data: QuestLifeData, id: string, draft: QuestDraft): QuestLifeData {
  return { ...data, quests: data.quests.map((quest) => quest.id === id ? { ...quest, ...draft } : quest) }
}

export function toggleQuestCompletion(data: QuestLifeData, id: string, completedAt = new Date().toISOString()): QuestLifeData {
  const quest = data.quests.find((item) => item.id === id)
  if (!quest) return data
  if (quest.status === 'active') {
    // Do not issue a second award if stale or corrupted state left a ledger event behind.
    if (data.rewardLedger.some((event) => event.questId === id)) return data
    const reward = getReward(quest.difficulty)
    return {
      ...data,
      totalXp: data.totalXp + reward.xp,
      coins: data.coins + reward.coins,
      quests: data.quests.map((item) => item.id === id ? { ...item, status: 'completed', completedAt, reward } : item),
      rewardLedger: [...data.rewardLedger, { id: createQuestId(), questId: id, reward, awardedAt: completedAt }],
    }
  }
  if (!quest.reward) return data
  const award = data.rewardLedger.find((event) => event.questId === id)
  if (!award) return data
  return {
    ...data,
    totalXp: Math.max(0, data.totalXp - award.reward.xp),
    coins: Math.max(0, data.coins - award.reward.coins),
    quests: data.quests.map((item) => item.id === id ? { ...item, status: 'active', completedAt: null, reward: null } : item),
    rewardLedger: data.rewardLedger.filter((event) => event.id !== award.id),
  }
}

export function removeQuest(data: QuestLifeData, id: string): QuestLifeData {
  return { ...data, quests: data.quests.filter((quest) => quest.id !== id) }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function validDate(value: unknown) {
  return value === null || (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00`)))
}

export function parseSavedData(raw: string): QuestLifeData {
  const parsed: unknown = JSON.parse(raw)
  if (!isRecord(parsed) || parsed.format !== 'questlife-save' || parsed.schemaVersion !== 1 || !Array.isArray(parsed.quests)) {
    throw new Error('存档格式或版本不受支持。')
  }
  const ids = new Set<string>()
  if (!Array.isArray(parsed.rewardLedger)) throw new Error('存档缺少奖励流水。')
  const ledgerIds = new Set<string>()
  const rewardsByQuest = new Map<string, RewardEvent[]>()
  let earnedXp = 0
  let earnedCoins = 0
  for (const item of parsed.rewardLedger) {
    if (!isRecord(item) || typeof item.id !== 'string' || !item.id || ledgerIds.has(item.id) || typeof item.questId !== 'string' || !item.questId || typeof item.awardedAt !== 'string' || Number.isNaN(Date.parse(item.awardedAt)) || !isRecord(item.reward) || !Number.isInteger(item.reward.xp) || (item.reward.xp as number) < 0 || !Number.isInteger(item.reward.coins) || (item.reward.coins as number) < 0) {
      throw new Error('存档中有无效的奖励流水。')
    }
    ledgerIds.add(item.id)
    const reward = { xp: item.reward.xp as number, coins: item.reward.coins as number }
    earnedXp += reward.xp
    earnedCoins += reward.coins
    const event: RewardEvent = { id: item.id, questId: item.questId, reward, awardedAt: item.awardedAt }
    rewardsByQuest.set(item.questId, [...(rewardsByQuest.get(item.questId) ?? []), event])
  }
  const quests: Quest[] = parsed.quests.map((item) => {
    if (!isRecord(item) || typeof item.id !== 'string' || !item.id || ids.has(item.id) || typeof item.title !== 'string' || item.title.trim().length < 1 || item.title.length > 80 || typeof item.description !== 'string' || item.description.length > 500 || !CATEGORIES.includes(item.category as Category) || !DIFFICULTIES.includes(item.difficulty as Difficulty) || !validDate(item.dueDate) || typeof item.createdAt !== 'string' || Number.isNaN(Date.parse(item.createdAt))) {
      throw new Error('存档中有无效或重复的任务数据。')
    }
    ids.add(item.id)
    const status = item.status
    const completedAt = item.completedAt
    let reward: Reward | null = null
    if (status === 'completed') {
      if (typeof completedAt !== 'string' || Number.isNaN(Date.parse(completedAt)) || !isRecord(item.reward) || !Number.isInteger(item.reward.xp) || (item.reward.xp as number) < 0 || !Number.isInteger(item.reward.coins) || (item.reward.coins as number) < 0) {
        throw new Error('存档中有不完整的已完成任务。')
      }
      reward = { xp: item.reward.xp as number, coins: item.reward.coins as number }
      const event = rewardsByQuest.get(item.id)
      if (event?.length !== 1 || event[0].reward.xp !== reward.xp || event[0].reward.coins !== reward.coins || event[0].awardedAt !== completedAt) {
        throw new Error('已完成任务与奖励流水不一致。')
      }
    } else if (status !== 'active' || completedAt !== null || item.reward !== null) {
      throw new Error('存档中的任务状态不一致。')
    } else if (rewardsByQuest.has(item.id)) {
      throw new Error('未完成任务不能保留奖励流水。')
    }
    return {
      id: item.id,
      title: item.title,
      description: item.description,
      category: item.category as Category,
      difficulty: item.difficulty as Difficulty,
      dueDate: item.dueDate as string | null,
      createdAt: item.createdAt,
      status,
      completedAt: completedAt as string | null,
      reward,
    }
  })
  if (!Number.isInteger(parsed.totalXp) || (parsed.totalXp as number) < 0 || !Number.isInteger(parsed.coins) || (parsed.coins as number) < 0 || parsed.totalXp !== earnedXp || parsed.coins !== earnedCoins) {
    throw new Error('存档中的 XP 或金币总数与任务奖励不一致。')
  }
  return { format: 'questlife-save', schemaVersion: 1, totalXp: parsed.totalXp as number, coins: parsed.coins as number, quests, rewardLedger: parsed.rewardLedger as RewardEvent[] }
}

export function loadSavedData(): { data: QuestLifeData; error: string | null } {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    return saved ? { data: parseSavedData(saved), error: null } : { data: DEFAULT_DATA, error: null }
  } catch (error) {
    return { data: DEFAULT_DATA, error: error instanceof Error ? error.message : '无法读取本地存档。' }
  }
}

export function saveData(data: QuestLifeData) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
}

export function stringifySavedData(data: QuestLifeData) {
  return JSON.stringify(data, null, 2)
}
