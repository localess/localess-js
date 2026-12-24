import { z } from 'zod';

export const zLocaleTranslationsSchema = z.record(z.string(), z.string());
