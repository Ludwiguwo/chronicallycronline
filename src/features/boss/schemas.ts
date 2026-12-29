import { z } from 'zod'
import { alarmMinutes, bossNames, weeklyResets } from './schedule'
import { buffNames, fieldNames } from './reports'
import { maxSpeechRate, minSpeechRate, voiceDefaults } from './speech'

export const taskSchema = z.object({
  id: z.string().min(1).max(100),
  name: z.string().trim().min(1).max(70),
  note: z.string().max(160).default(''),
  reset: z.enum(['daily', ...weeklyResets]),
  target: z.number().int().min(1).max(99),
  progress: z.number().int().min(0).max(99).default(0),
  period: z.number().int().nullable().default(null),
  boss: z.enum(bossNames).optional(),
})

export const settingsSchema = z.object({
  on: z.boolean(),
  selected: z.array(z.enum(bossNames)).max(bossNames.length),
  leads: z
    .array(
      z
        .number()
        .int()
        .refine((n) => alarmMinutes.some((value) => value === n)),
    )
    .nonempty()
    .max(alarmMinutes.length),
  volume: z.number().min(0).max(100),
  sound: z.boolean(),
  browser: z.boolean(),
  speech: z.boolean(),
  voice: z.string().max(512).default(voiceDefaults.voice),
  speechRate: z.number().min(minSpeechRate).max(maxSpeechRate).default(voiceDefaults.speechRate),
  greater: z.boolean(),
  threshold: z.number().int().min(1).max(10),
  cave: z.array(z.enum(['open', 'closed'])).max(2),
  buffs: z.array(z.enum(buffNames)).max(buffNames.length),
  fields: z.array(z.enum(fieldNames)).max(fieldNames.length).default([]),
})

export const timerSchema = z.object({
  id: z.string().min(1).max(100),
  name: z.string().trim().min(1).max(60),
  zone: z.string().refine((zone) => {
    try {
      new Intl.DateTimeFormat('en', { timeZone: zone })
      return true
    } catch {
      return false
    }
  }),
  active: z.boolean(),
  slots: z
    .array(
      z.object({
        time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
        days: z.array(z.number().int().min(0).max(6)).nonempty().max(7),
      }),
    )
    .nonempty()
    .max(12),
})
