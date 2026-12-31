import { z } from 'zod'

export const modelNameSchema = z.string().trim().min(1).max(100)
