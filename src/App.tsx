import { useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import {
  Activity, ArrowRight, Award, BookOpen, Check, ChevronDown,
  CircleHelp, Compass, Flame, Gem, Heart, Leaf, Menu, Pencil, Plus,
  Search, Settings2, Shield, Sparkles, Swords, Target, Trash2, X,
} from 'lucide-react'
import {
  CATEGORIES, DIFFICULTIES, addQuest, editQuest, getLevelProgress, getReward,
  loadSavedData, parseSavedData, removeQuest, saveData, stringifySavedData, toggleQuestCompletion,
  type Category, type Difficulty, type Quest, type QuestLifeData,
} from './domain/quest'

type QuestForm = {
  title: string
  description: string
  category: Category
  difficulty: Difficulty
  dueDate: string
}

const emptyForm: QuestForm = { title: '', description: '', category: '个人', difficulty: '简单', dueDate: '' }
const iconByCategory = { 工作: Compass, 个人: Sparkles, 健康: Heart, 学习: BookOpen, 其他: Target }
const toneByCategory = { 工作: 'lavender', 个人: 'gold', 健康: 'peach', 学习: 'mint', 其他: 'gold' }

function formatDueDate(value: string | null) {
  if (!value) return '未设置期限'
  const today = new Date()
  const todayString = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`
  const tomorrow = new Date(today)
  tomorrow.setDate(today.getDate() + 1)
  const tomorrowString = `${tomorrow.getFullYear()}-${String(tomorrow.getMonth() + 1).padStart(2, '0')}-${String(tomorrow.getDate()).padStart(2, '0')}`
  if (value === todayString) return '今天'
  if (value === tomorrowString) return '明天'
  return `${value.slice(5, 7)}月${value.slice(8, 10)}日`
}

function App() {
  const [initial] = useState(loadSavedData)
  const [data, setData] = useState(initial.data)
  const [storageError, setStorageError] = useState(initial.error)
  const [activeNav, setActiveNav] = useState('冒险大厅')
  const [showAll, setShowAll] = useState(false)
  const [notice, setNotice] = useState('')
  const [menuOpen, setMenuOpen] = useState(false)
  const [modalOpen, setModalOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [form, setForm] = useState<QuestForm>(emptyForm)
  const [formError, setFormError] = useState('')
  const [backupOpen, setBackupOpen] = useState(false)
  const [pendingImport, setPendingImport] = useState<QuestLifeData | null>(null)
  const [backupError, setBackupError] = useState('')
  const importInput = useRef<HTMLInputElement>(null)

  const completed = data.quests.filter((quest) => quest.status === 'completed').length
  const activeCount = data.quests.length - completed
  const visibleQuests = showAll ? data.quests : data.quests.slice(0, 3)
  const levelProgress = getLevelProgress(data.totalXp)
  const progressPercent = Math.round((levelProgress.xpIntoLevel / levelProgress.xpNeeded) * 100)

  function notify(message: string) {
    setNotice(message)
    window.setTimeout(() => setNotice(''), 2800)
  }

  function commit(nextData: typeof data, successMessage: string) {
    if (storageError) {
      notify(`本地存档不可用，操作未保存：${storageError}`)
      return false
    }
    try {
      saveData(nextData)
      setData(nextData)
      notify(successMessage)
      return true
    } catch {
      setStorageError('浏览器拒绝写入本地存储。')
      notify('无法保存到此浏览器，请检查存储空间或浏览器设置。')
      return false
    }
  }

  function openCreateForm() {
    setEditingId(null)
    setForm(emptyForm)
    setFormError('')
    setModalOpen(true)
  }

  function openEditForm(quest: Quest) {
    setEditingId(quest.id)
    setForm({ title: quest.title, description: quest.description, category: quest.category, difficulty: quest.difficulty, dueDate: quest.dueDate ?? '' })
    setFormError('')
    setModalOpen(true)
  }

  function closeForm() {
    setEditingId(null)
    setFormError('')
    setModalOpen(false)
  }

  function submitQuest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const title = form.title.trim()
    if (!title || title.length > 80 || form.description.length > 500) {
      setFormError('标题需为 1–80 个字符，描述不能超过 500 个字符。')
      return
    }
    if (form.dueDate && Number.isNaN(Date.parse(`${form.dueDate}T00:00:00`))) {
      setFormError('请选择有效的截止日期。')
      return
    }
    const draft = { title, description: form.description.trim(), category: form.category, difficulty: form.difficulty, dueDate: form.dueDate || null }
    if (editingId) {
      const nextData = editQuest(data, editingId, draft)
      if (commit(nextData, '任务已更新')) closeForm()
      return
    }
    if (commit(addQuest(data, draft), '新任务已添加')) closeForm()
  }

  function toggleCompletion(quest: Quest) {
    if (quest.status === 'active') {
      const reward = getReward(quest.difficulty)
      commit(toggleQuestCompletion(data, quest.id), `任务完成！获得 ${reward.xp} XP 和 ${reward.coins} 金币`)
      return
    }
    const reward = quest.reward
    if (!reward) {
      notify('任务奖励记录缺失，无法取消完成。')
      return
    }
    commit(toggleQuestCompletion(data, quest.id), `已取消完成，扣回 ${reward.xp} XP 和 ${reward.coins} 金币`)
  }

  function deleteQuest() {
    if (!deletingId) return
    const id = deletingId
    const quest = data.quests.find((item) => item.id === id)
    if (!quest) return
    const nextData = removeQuest(data, id)
    if (commit(nextData, quest.status === 'completed' ? '任务已删除，已获得奖励保留' : '任务已删除')) setDeletingId(null)
  }

  function exportBackup() {
    if (storageError) {
      setBackupError(`当前存档无法确认有效，暂不能导出：${storageError}`)
      return
    }
    const blob = new Blob([`${stringifySavedData(data)}\n`], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `questlife-backup-${new Date().toISOString().slice(0, 10)}.json`
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
    notify('JSON 备份已导出')
  }

  async function selectBackup(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0]
    event.currentTarget.value = ''
    if (!file) return
    setBackupError('')
    try {
      const parsed = parseSavedData(await file.text())
      setPendingImport(parsed)
    } catch (error) {
      setBackupError(error instanceof Error ? error.message : '无法读取这个备份文件。')
    }
  }

  function confirmImport() {
    if (!pendingImport) return
    try {
      saveData(pendingImport)
      setData(pendingImport)
      setStorageError(null)
      setPendingImport(null)
      setBackupOpen(false)
      setBackupError('')
      notify('备份已导入，当前数据已替换')
    } catch {
      setBackupError('无法写入本地存储，导入未完成。请检查浏览器存储设置。')
      setPendingImport(null)
    }
  }

  return (
    <div className="app-shell">
      <aside className={`sidebar ${menuOpen ? 'sidebar-open' : ''}`}>
        <a className="brand" href="#home" aria-label="QuestLife 首页" onClick={() => setActiveNav('冒险大厅')}>
          <span className="brand-mark"><Swords size={21} strokeWidth={2.3} /></span>
          <span>quest<span className="brand-life">life</span><small>YOUR DAILY ADVENTURE</small></span>
        </a>
        <div className="side-label">冒险者面板</div>
        <nav className="primary-nav" aria-label="主导航">
          <button className={`nav-item ${activeNav === '冒险大厅' ? 'active' : ''}`} onClick={() => { setActiveNav('冒险大厅'); setMenuOpen(false) }}><Compass size={18} strokeWidth={1.8} /><span>冒险大厅</span></button>
          <button className={`nav-item ${activeNav === '我的任务' ? 'active' : ''}`} onClick={() => { setActiveNav('我的任务'); setMenuOpen(false) }}><Swords size={18} strokeWidth={1.8} /><span>我的任务</span><span className="nav-count">{activeCount}</span></button>
          <button className={`nav-item ${activeNav === '成长记录' ? 'active' : ''}`} onClick={() => { setActiveNav('成长记录'); setMenuOpen(false) }}><Activity size={18} strokeWidth={1.8} /><span>成长记录</span></button>
        </nav>
        <div className="side-label side-label-spaced">你的旅程</div>
        <div className="journey-card">
          <div className="journey-top"><span className="journey-icon"><Shield size={19} /></span><span className="journey-status"><i /> 冒险进行中</span></div>
          <strong>成为更好的自己</strong><p>每个小小的行动，<br />都在书写新的故事。</p>
          <div className="journey-track"><span /></div><div className="journey-meta"><span>本周旅程</span><b>4 / 7 天</b></div>
        </div>
        <div className="sidebar-bottom">
          <button className="nav-item" onClick={() => notify('帮助中心即将开放')}><CircleHelp size={18} /><span>帮助与指南</span></button>
          <button className="nav-item" onClick={() => { setBackupError(''); setBackupOpen(true) }}><Settings2 size={18} /><span>设置与备份</span></button>
          <div className="user-card"><div className="avatar">L</div><div className="user-info"><strong>旅途中的你</strong><span>Lv. {String(levelProgress.level).padStart(2, '0')} 冒险者</span></div><ChevronDown size={16} className="user-chevron" /></div>
        </div>
      </aside>

      {menuOpen && <button aria-label="关闭导航菜单" className="mobile-scrim" onClick={() => setMenuOpen(false)} />}

      <main className="main-area" id="home">
        <header className="topbar">
          <button className="mobile-menu icon-button" aria-label="打开导航菜单" onClick={() => setMenuOpen(true)}><Menu size={21} /></button>
          <div className="breadcrumbs"><span>我的世界</span><span className="crumb-separator">/</span><strong>{activeNav}</strong></div>
          <div className="top-actions"><span className="today-label">今日任务日志</span><button className="icon-button search-button" aria-label="搜索任务" onClick={() => notify('搜索功能即将开放')}><Search size={19} /></button><button className="top-avatar" aria-label="玩家资料">L</button></div>
        </header>

        <div className={`content-wrap ${activeNav === '成长记录' ? 'growth-view' : ''}`}>
          <section className="welcome-row">
            <div><div className="eyebrow"><Sparkles size={14} /> 你的冒险日志 <span className="eyebrow-line" /></div><h1>早上好，冒险者 <span className="wave">✦</span></h1><p className="welcome-copy">新的一天，新的可能。准备好继续你的旅程了吗？</p></div>
            <button className="date-pill" onClick={openCreateForm}><span className="date-dot" /> 添加任务 <Plus size={14} /></button>
          </section>

          <section className="hero-card" aria-label="冒险者等级与经验值">
            <div className="hero-decoration hero-orb-one" /><div className="hero-decoration hero-orb-two" /><div className="hero-decoration hero-sparkle">✳</div>
            <div className="hero-main"><div className="level-badge"><div className="level-ring"><span>LV</span><strong>{String(levelProgress.level).padStart(2, '0')}</strong></div><div className="level-copy"><span>当前等级</span><strong>晨光探索者</strong><small>距离下一级还有一小步</small></div></div>
              <div className="xp-section"><div className="xp-heading"><span>经验值进度</span><strong><b>{levelProgress.xpIntoLevel}</b> <i>/</i> {levelProgress.xpNeeded} XP</strong></div><div className="xp-track"><span style={{ width: `${progressPercent}%` }} /></div><div className="xp-foot"><span><Sparkles size={13} /> 再获得 <b>{levelProgress.xpNeeded - levelProgress.xpIntoLevel} XP</b> 即可升级</span><span>{progressPercent}%</span></div></div>
            </div>
            <div className="hero-divider" />
            <div className="hero-rewards"><div className="reward-icon coin-icon"><Gem size={20} fill="currentColor" /></div><div><span>冒险金币</span><strong>{data.coins.toLocaleString()} <small>枚</small></strong></div><span className="reward-change">累计获得</span></div>
          </section>

          <section className="stats-grid" aria-label="任务统计">
            <article className="stat-card"><div className="stat-top"><span>任务完成进度</span><span className="stat-icon green"><Target size={17} /></span></div><div className="stat-value">{completed}<span> / {data.quests.length}</span><small>项已完成</small></div><div className="stat-progress"><span style={{ width: `${data.quests.length ? (completed / data.quests.length) * 100 : 0}%` }} /></div><div className="stat-note"><span className="tiny-check"><Check size={10} /></span>{activeCount} 项待完成</div></article>
            <article className="stat-card"><div className="stat-top"><span>连续冒险</span><span className="stat-icon orange"><Flame size={17} /></span></div><div className="stat-value">12<small>天</small></div><div className="streak-days"><span className="streak-done">一</span><span className="streak-done">二</span><span className="streak-done">三</span><span className="streak-done">四</span><span className="streak-done">五</span><span>六</span><span>日</span></div><div className="stat-note"><Flame size={12} className="note-flame" /> 再坚持 2 天，解锁新徽章</div></article>
            <article className="stat-card weekly-card"><div className="stat-top"><span>累计获得经验</span><span className="stat-icon purple"><Activity size={17} /></span></div><div className="stat-value">{data.totalXp}<small> XP</small></div><div className="mini-chart" aria-label="本周经验趋势"><span style={{ height: '32%' }} /><span style={{ height: '53%' }} /><span style={{ height: '42%' }} /><span style={{ height: '76%' }} /><span className="chart-today" style={{ height: '62%' }} /><span style={{ height: '88%' }} /><span style={{ height: '45%' }} /></div><div className="stat-note"><span className="trend-up">由已完成任务获得</span></div></article>
          </section>

          <section className="quests-section">
            <div className="section-heading"><div><div className="section-title"><h2>{activeNav === '我的任务' ? '我的任务' : '今日冒险'}</h2><span className="quest-count">{activeCount} 项待完成</span></div><p>每一步都算数，选一个任务开始吧。</p></div><button className="text-link" onClick={() => setShowAll((value) => !value)}>{showAll ? '收起' : '查看全部'} <ArrowRight size={15} /></button></div>
            {visibleQuests.length ? <div className="quest-list">{visibleQuests.map((quest) => {
              const Icon = iconByCategory[quest.category]
              const tone = toneByCategory[quest.category]
              const reward = quest.reward ?? getReward(quest.difficulty)
              return <article className={`quest-row ${quest.status === 'completed' ? 'quest-complete' : ''}`} key={quest.id}>
                <div className={`quest-symbol ${tone}`}><Icon size={19} strokeWidth={1.8} /></div>
                <div className="quest-info"><div className="quest-name-line"><h3 title={quest.title}>{quest.title}</h3>{quest.status === 'completed' && <span className="completed-tag"><Check size={11} /> 已完成</span>}</div>{quest.description && <p className="quest-description">{quest.description}</p>}<div className="quest-meta"><span className={`category-tag ${tone}`}>{quest.category}</span><span className="meta-dot" /><span>{quest.difficulty}</span><span className="meta-dot" /><span className="quest-due">{formatDueDate(quest.dueDate)}</span></div></div>
                <div className="quest-reward" title={`${reward.xp} XP，${reward.coins} 金币`}><Sparkles size={14} /><strong>+{reward.xp}</strong><span>XP</span></div>
                <div className="quest-actions"><button className="quest-icon-button edit-quest" aria-label={`编辑${quest.title}`} title="编辑任务" onClick={() => openEditForm(quest)}><Pencil size={14} /></button><button className="quest-icon-button delete-quest" aria-label={`删除${quest.title}`} title="删除任务" onClick={() => setDeletingId(quest.id)}><Trash2 size={14} /></button><button className={`complete-button ${quest.status === 'completed' ? 'is-done' : ''}`} onClick={() => toggleCompletion(quest)} aria-label={quest.status === 'completed' ? `取消完成${quest.title}` : `完成${quest.title}`} title={quest.status === 'completed' ? '取消完成并扣回奖励' : '完成任务并领取奖励'}>{quest.status === 'completed' ? <Check size={16} /> : <ArrowRight size={16} />}</button></div>
              </article>
            })}</div> : <div className="empty-quests"><Target size={22} /><strong>还没有任务</strong><span>创建一项小目标，开始你的下一段冒险。</span><button onClick={openCreateForm}>创建任务</button></div>}
            <button className="add-quest" onClick={openCreateForm}><span><Plus size={17} /></span> 开启一项新冒险</button>
          </section>

          <section className="bottom-grid"><article className="quote-card"><div className="quote-mark">“</div><div><p>伟大的旅程，始于迈出的第一小步。</p><span>今日冒险箴言</span></div><Leaf className="quote-leaf" size={34} /></article><article className="level-tip"><div className="tip-icon"><Shield size={19} /></div><div><strong>离下一级越来越近了！</strong><p>完成一个普通任务，大约就能看到进度条明显前进。</p></div><ArrowRight size={16} className="tip-arrow" /></article></section>
          <footer className="footer-note"><span>由每一个小小的坚持组成 <span className="footer-star">✦</span></span><span>你的进度保存在此设备中</span></footer>
          {activeNav === '成长记录' && <section className="growth-panel" aria-label="RPG 成长记录">
            <div className="growth-intro"><div className="eyebrow"><Sparkles size={14} /> 角色成长 <span className="eyebrow-line" /></div><h1>成长记录</h1><p className="welcome-copy">每一份经验都来自你亲自完成的冒险。</p></div>
            <section className="growth-level-card" aria-label="等级成长进度"><div className="growth-level-badge"><span>LV</span><strong>{String(levelProgress.level).padStart(2, '0')}</strong></div><div className="growth-level-main"><span>当前等级 · 晨光探索者</span><strong>{data.totalXp.toLocaleString()} XP <small>累计经验</small></strong><div className="growth-track"><span style={{ width: `${progressPercent}%` }} /></div><small>本级 {levelProgress.xpIntoLevel} / {levelProgress.xpNeeded} XP · 距离下一级还差 {levelProgress.xpNeeded - levelProgress.xpIntoLevel} XP</small></div></section>
            <div className="growth-summary"><article><span>累计获得经验</span><strong>{data.totalXp.toLocaleString()} <small>XP</small></strong></article><article><span>冒险金币</span><strong>{data.coins.toLocaleString()} <small>枚</small></strong></article><article><span>完成冒险</span><strong>{completed} <small>项</small></strong></article></div>
            <section className="growth-history"><div className="growth-section-heading"><div><h2>奖励记录</h2><p>每项已完成任务只保留一条当前有效奖励。</p></div><Award size={20} /></div>{data.rewardLedger.length ? <div className="growth-events">{[...data.rewardLedger].reverse().map((event) => { const quest = data.quests.find((item) => item.id === event.questId); return <article className="growth-event" key={event.id}><span className="growth-event-icon"><Check size={16} /></span><div className="growth-event-copy"><strong>{quest?.title ?? '已删除的任务'}</strong><small>{new Date(event.awardedAt).toLocaleString()}</small></div><strong className="growth-event-reward">+{event.reward.xp} XP <small>+{event.reward.coins} 金币</small></strong></article> })}</div> : <div className="growth-empty"><Sparkles size={19} /><span>完成第一项任务后，经验奖励会记录在这里。</span></div>}</section>
            <p className="growth-formula">升级规则：从 1 级升到 2 级需要 100 XP；之后每升一级，所需 XP 增加 100。取消完成会撤回该次奖励，重复点击不能叠加奖励。</p>
          </section>}
          {storageError && <p className="storage-warning" role="alert">本地存档未能读取或写入：{storageError}。当前任务更改不会保存。</p>}
        </div>
      </main>

      {modalOpen && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) closeForm() }}><section className="quest-modal" role="dialog" aria-modal="true" aria-labelledby="quest-form-title"><div className="modal-heading"><div><span className="modal-eyebrow">QUEST EDITOR</span><h2 id="quest-form-title">{editingId ? '编辑任务' : '开启新冒险'}</h2></div><button className="modal-close" aria-label="关闭表单" onClick={closeForm}><X size={18} /></button></div><form onSubmit={submitQuest}><label className="form-field">任务名称 <span>*</span><input autoFocus maxLength={80} value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} placeholder="例如：读 20 页书" required /></label><label className="form-field">任务描述<textarea maxLength={500} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} placeholder="写一点提示或完成标准（可选）" rows={3} /><small>{form.description.length}/500</small></label><div className="form-row"><label className="form-field">分类<select value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value as Category })}>{CATEGORIES.map((category) => <option key={category}>{category}</option>)}</select></label><label className="form-field">难度<select value={form.difficulty} onChange={(event) => setForm({ ...form, difficulty: event.target.value as Difficulty })}>{DIFFICULTIES.map((difficulty) => <option key={difficulty} value={difficulty}>{difficulty}（{getReward(difficulty).xp} XP / {getReward(difficulty).coins} 金币）</option>)}</select></label></div><label className="form-field">截止日期<input type="date" value={form.dueDate} onChange={(event) => setForm({ ...form, dueDate: event.target.value })} /></label>{formError && <p className="form-error" role="alert">{formError}</p>}<div className="form-actions"><button type="button" className="cancel-button" onClick={closeForm}>取消</button><button type="submit" className="save-button">{editingId ? '保存修改' : '创建任务'}</button></div></form></section></div>}

      {deletingId && <div className="modal-backdrop"><section className="confirm-modal" role="alertdialog" aria-modal="true" aria-labelledby="delete-title" aria-describedby="delete-description"><div className="confirm-icon"><Trash2 size={20} /></div><h2 id="delete-title">删除这项任务？</h2><p id="delete-description">{data.quests.find((quest) => quest.id === deletingId)?.status === 'completed' ? '已获得的 XP 和金币会保留。' : '删除后无法恢复这项任务。'}</p><div className="form-actions"><button className="cancel-button" onClick={() => setDeletingId(null)}>取消</button><button className="delete-confirm-button" onClick={deleteQuest}>确认删除</button></div></section></div>}
      {backupOpen && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setBackupOpen(false) }}><section className="confirm-modal backup-modal" role="dialog" aria-modal="true" aria-labelledby="backup-title"><div className="modal-heading"><div><span className="modal-eyebrow">LOCAL SAVE</span><h2 id="backup-title">数据保存与备份</h2></div><button className="modal-close" aria-label="关闭备份面板" onClick={() => setBackupOpen(false)}><X size={18} /></button></div><p>进度保存在此浏览器。导出 JSON 可以留存备份，导入会替换当前存档。</p><div className="backup-actions"><button className="save-button" onClick={exportBackup}>导出 JSON 备份</button><button className="cancel-button" onClick={() => importInput.current?.click()}>选择 JSON 导入</button><input ref={importInput} className="backup-file-input" type="file" accept=".json,application/json" aria-label="选择 JSON 备份文件" onChange={selectBackup} /></div>{backupError && <p className="form-error" role="alert">{backupError}</p>}<small className="backup-note">导入前会完整校验文件；确认替换前不会更改当前数据。</small></section></div>}
      {pendingImport && <div className="modal-backdrop"><section className="confirm-modal" role="alertdialog" aria-modal="true" aria-labelledby="import-title" aria-describedby="import-description"><div className="confirm-icon"><Shield size={20} /></div><h2 id="import-title">替换当前存档？</h2><p id="import-description">备份已通过校验，包含 {pendingImport.quests.length} 项任务、{pendingImport.totalXp} XP 和 {pendingImport.coins} 金币。确认后当前数据将被替换。</p><div className="form-actions"><button className="cancel-button" onClick={() => setPendingImport(null)}>取消</button><button className="save-button" onClick={confirmImport}>确认导入</button></div></section></div>}
      {notice && <div className="toast" role="status"><span><Check size={15} /></span>{notice}<button aria-label="关闭通知" onClick={() => setNotice('')}><X size={15} /></button></div>}
    </div>
  )
}

export default App
