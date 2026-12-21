import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import App from './App'
import { DEFAULT_DATA } from './domain/quest'

const storage = new Map<string, string>()
const localStorageMock = {
  getItem: (key: string) => storage.get(key) ?? null,
  setItem: (key: string, value: string) => { storage.set(key, String(value)) },
  removeItem: (key: string) => { storage.delete(key) },
  clear: () => { storage.clear() },
  key: (index: number) => [...storage.keys()][index] ?? null,
  get length() { return storage.size },
}
Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: localStorageMock })

afterEach(() => {
  cleanup()
  localStorageMock.clear()
})

describe('QuestLife quest UI', () => {
  it('adds, edits, completes, cancels completion, deletes and persists a quest without losing Dashboard rewards', () => {
    const { unmount } = render(<App />)
    const dashboard = () => screen.getByRole('region', { name: '冒险者等级与经验值' })

    expect(dashboard().textContent).toContain('0 / 100 XP')
    expect(dashboard().textContent).toContain('0 枚')

    fireEvent.click(screen.getByRole('button', { name: '开启一项新冒险' }))
    let dialog = screen.getByRole('dialog', { name: '开启新冒险' })
    fireEvent.change(within(dialog).getByLabelText(/任务名称/), { target: { value: '验收任务' } })
    fireEvent.change(within(dialog).getByLabelText(/任务描述/), { target: { value: '测试 CRUD 和奖励' } })
    fireEvent.change(within(dialog).getByLabelText('分类'), { target: { value: '工作' } })
    fireEvent.change(within(dialog).getByLabelText('难度'), { target: { value: '困难' } })
    fireEvent.click(within(dialog).getByRole('button', { name: '创建任务' }))

    expect(screen.getByText('验收任务')).toBeTruthy()
    expect(screen.getAllByText('4 项待完成').length).toBe(2)

    fireEvent.click(screen.getByRole('button', { name: '编辑验收任务' }))
    dialog = screen.getByRole('dialog', { name: '编辑任务' })
    fireEvent.change(within(dialog).getByLabelText(/任务名称/), { target: { value: '已修改任务' } })
    fireEvent.change(within(dialog).getByLabelText('难度'), { target: { value: '简单' } })
    fireEvent.click(within(dialog).getByRole('button', { name: '保存修改' }))
    expect(screen.getByText('已修改任务')).toBeTruthy()
    expect(screen.queryByText('验收任务')).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: '完成已修改任务' }))
    expect(dashboard().textContent).toContain('10 / 100 XP')
    expect(dashboard().textContent).toContain('5 枚')
    expect(screen.getByText('已完成')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: '取消完成已修改任务' }))
    expect(dashboard().textContent).toContain('0 / 100 XP')
    expect(dashboard().textContent).toContain('0 枚')
    expect(screen.queryByText('已完成')).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: '完成已修改任务' }))
    expect(dashboard().textContent).toContain('10 / 100 XP')
    fireEvent.click(screen.getByRole('button', { name: '成长记录' }))
    expect(screen.getByRole('region', { name: 'RPG 成长记录' }).textContent).toContain('已修改任务')
    expect(screen.getByRole('region', { name: 'RPG 成长记录' }).textContent).toContain('+10 XP')
    expect(screen.getByRole('region', { name: 'RPG 成长记录' }).textContent).toContain('本级 10 / 100 XP')
    fireEvent.click(screen.getByRole('button', { name: '冒险大厅' }))
    expect(dashboard().textContent).toContain('10 / 100 XP')
    fireEvent.click(screen.getByRole('button', { name: '删除已修改任务' }))
    fireEvent.click(screen.getByRole('button', { name: '取消' }))
    expect(screen.getByText('已修改任务')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: '删除已修改任务' }))
    fireEvent.click(screen.getByRole('button', { name: '确认删除' }))
    expect(screen.queryByText('已修改任务')).toBeNull()
    expect(dashboard().textContent).toContain('10 / 100 XP')
    expect(dashboard().textContent).toContain('5 枚')

    unmount()
    render(<App />)
    expect(screen.queryByText('已修改任务')).toBeNull()
    expect(screen.getByText('读完《原子习惯》第三章')).toBeTruthy()
    expect(screen.getByRole('region', { name: '冒险者等级与经验值' }).textContent).toContain('10 / 100 XP')
    expect(screen.getByRole('region', { name: '冒险者等级与经验值' }).textContent).toContain('5 枚')
  })

  it('exports the saved JSON and imports a validated backup after confirmation, preserving it across reload', async () => {
    const { unmount } = render(<App />)
    const createQuest = (title: string) => {
      fireEvent.click(screen.getByRole('button', { name: '开启一项新冒险' }))
      const dialog = screen.getByRole('dialog', { name: '开启新冒险' })
      fireEvent.change(within(dialog).getByLabelText(/任务名称/), { target: { value: title } })
      fireEvent.click(within(dialog).getByRole('button', { name: '创建任务' }))
    }

    createQuest('备份中的任务')
    const backupJson = storage.get('questlife.save.v1')!
    createQuest('稍后创建的任务')

    const originalCreate = URL.createObjectURL
    const originalRevoke = URL.revokeObjectURL
    let downloadedBlob: Blob | undefined
    let downloadName = ''
    Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: (blob: Blob) => { downloadedBlob = blob; return 'blob:questlife-test' } })
    Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: () => undefined })
    const originalClick = HTMLAnchorElement.prototype.click
    HTMLAnchorElement.prototype.click = function () { downloadName = this.download }
    fireEvent.click(screen.getByRole('button', { name: '设置与备份' }))
    fireEvent.click(screen.getByRole('button', { name: '导出 JSON 备份' }))
    expect(downloadName).toMatch(/^questlife-backup-\d{4}-\d{2}-\d{2}\.json$/)
    expect(downloadedBlob?.type).toBe('application/json')

    const file = new File([backupJson], 'questlife-backup.json', { type: 'application/json' })
    Object.defineProperty(file, 'text', { value: async () => backupJson })
    const input = screen.getByLabelText('选择 JSON 备份文件') as HTMLInputElement
    fireEvent.change(input, { target: { files: [file] } })
    const confirmation = await screen.findByRole('alertdialog', { name: '替换当前存档？' })
    expect(confirmation.textContent).toContain('4 项任务')
    fireEvent.click(within(confirmation).getByRole('button', { name: '确认导入' }))
    expect(screen.getByText('备份中的任务')).toBeTruthy()
    expect(screen.queryByText('稍后创建的任务')).toBeNull()

    unmount()
    render(<App />)
    expect(screen.getByText('备份中的任务')).toBeTruthy()
    expect(screen.queryByText('稍后创建的任务')).toBeNull()

    HTMLAnchorElement.prototype.click = originalClick
    if (originalCreate) Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: originalCreate })
    else Reflect.deleteProperty(URL, 'createObjectURL')
    if (originalRevoke) Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: originalRevoke })
    else Reflect.deleteProperty(URL, 'revokeObjectURL')
  })

  it('rejects an invalid JSON backup without replacing the current save', async () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: '设置与备份' }))
    const file = new File(['{bad json'], 'invalid.json', { type: 'application/json' })
    Object.defineProperty(file, 'text', { value: async () => '{bad json' })
    fireEvent.change(screen.getByLabelText('选择 JSON 备份文件'), { target: { files: [file] } })
    expect(await screen.findByRole('alert')).toBeTruthy()
    expect(screen.getByText('读完《原子习惯》第三章')).toBeTruthy()
  })

  it('shows a useful empty state and keeps task creation available', () => {
    localStorageMock.setItem('questlife.save.v1', JSON.stringify({ ...DEFAULT_DATA, quests: [] }))
    render(<App />)
    expect(screen.getByText('还没有任务')).toBeTruthy()
    expect(screen.getByRole('region', { name: '冒险者等级与经验值' }).textContent).toContain('0 / 100 XP')
    fireEvent.click(screen.getByRole('button', { name: '创建任务' }))
    expect(screen.getByRole('dialog', { name: '开启新冒险' })).toBeTruthy()
  })
})
