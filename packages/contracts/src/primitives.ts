import { z } from 'zod'

export const Text = z.string().regex(/\S/)
export const Diet = z.enum(['veg', 'jain', 'eggetarian', 'nonveg'])
export type Diet = z.infer<typeof Diet>
export const KnownAllergen = z.enum([
  'peanut',
  'tree_nut',
  'soy',
  'egg',
  'shellfish',
  'gluten',
  'dairy',
])
// Preserve unfamiliar labels for the future policy layer to block.
export const Allergens = z.array(Text)
export const RestaurantId = z.string().regex(/^R[0-9]{3}$/)
export const DishId = z.string().regex(/^D[0-9]{4}$/)
export const Id = z.uuid()
export const ConfirmationId = z
  .string()
  .regex(/^\S+$/)
  .describe('Opaque backend confirmation reference')
export const Time = z.iso.datetime()
export const Count = z.int().nonnegative()
export const Quantity = z.int().min(1).max(99).describe('Number of portions, 1–99')
export const Spice = z.int().min(0).max(5)
export const Rating = z.number().min(0).max(5)
export const Paise = z.int().min(0).max(2147483647).brand<'Paise'>()
export type Paise = z.infer<typeof Paise>
// Use decimal digits, avoiding binary floating-point rounding of e.g. 1.15 × 100.
export const Money = z
  .number()
  .min(0)
  .max(21474836.47)
  .refine((n) => /^\d+(?:\.\d{1,2})?$/.test(String(n)), 'At most two decimal places')
  .meta({ multipleOf: 0.01, description: 'INR, up to two decimals' })
export function toPaise(amount: number): Paise {
  const [whole, fraction = ''] = String(Money.parse(amount)).split('.')
  return Paise.parse(Number(whole) * 100 + Number(fraction.padEnd(2, '0')))
}
export function toRupees(amount: number) {
  return Paise.parse(amount) / 100
}
export const EvalProfile = z.strictObject({
  diet: Diet,
  allergens: Allergens,
  city: Text,
  budget: Money,
})
export const EvalToken = z.strictObject({ token: z.string().regex(/^\S+$/) })
export const ProfileInput = EvalProfile.extend({
  address: Text,
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  memory_enabled: z.boolean().optional(),
})
export const Profile = ProfileInput.extend({ revision: Count })
export type Profile = z.infer<typeof Profile>
export type EvalProfile = z.infer<typeof EvalProfile>
export const Failure = z.strictObject({
  request_id: Id,
  error: z.strictObject({
    code: z.string().regex(/^[A-Z][A-Z0-9_]*$/),
    message: Text,
    retryable: z.boolean(),
    field: Text.optional(),
  }),
})
