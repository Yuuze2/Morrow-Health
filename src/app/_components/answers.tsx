import { fields, type Answers, type Step } from '@/contracts/assessment'

export const steps = [1, 2, 3] as const
export const titles = { 1: '基本信息', 2: '身体与目标', 3: '运动频率' }
export const labels = {
  sex: '性别', age: '年龄', goal: '目标', heightCm: '身高', weightKg: '当前体重',
  targetWeightKg: '目标体重', exerciseFrequency: '运动频率',
}
export const choices = {
  sex: { female: '女', male: '男' },
  goal: { lose: '减重', maintain: '维持体重' },
  exerciseFrequency: { never: '从不', monthly: '每月数次', weekly: '每周数次', daily: '几乎每天' },
}
export const units = { age: '岁', heightCm: 'cm', weightKg: 'kg', targetWeightKg: 'kg' }

function format(key: keyof Answers, answers: Answers) {
  const value = answers[key]
  if (value === undefined) return '未填写'
  if (typeof value === 'number' && key in units) return value + ' ' + units[key as keyof typeof units]
  if (key in choices) {
    const options: Record<string, string> = choices[key as keyof typeof choices]
    return options[value]
  }
}

export function AnswerList({ step, answers }: { step: Step; answers: Answers }) {
  return <dl>{fields[step].map(key => (
    <div key={key}><dt>{labels[key]}</dt><dd>{format(key, answers)}</dd></div>
  ))}</dl>
}
