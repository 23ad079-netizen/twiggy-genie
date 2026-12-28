import { readFileSync } from 'node:fs'
const restaurants = JSON.parse(readFileSync('restaurants.json'))
const dishes = JSON.parse(readFileSync('dishes.json'))
export const held = [
  ['Please find me some medu vada', 'medu vada'],
  ['Show me lemon rice options', 'lemon rice'],
  ['Search for some paneer butter masala', 'paneer butter masala'],
  ['Do you serve rava upma?', 'rava upma'],
  ['What rasmalai is available today?', 'rasmalai'],
  ['Show me the dabeli', 'dabeli'],
  ['List some pav bhaji choices', 'pav bhaji'],
  ['Look for a fruit custard please', 'fruit custard'],
  ['Find me an aloo paratha', 'aloo paratha'],
  ['Show restaurants serving bhel puri', 'bhel puri'],
  ['Do you offer kadai paneer?', 'kadai paneer'],
  ['Search for chole bhature options', 'chole bhature'],
  ['Please show me dal makhani', 'dal makhani'],
  ['Find veg hakka noodles dishes', 'veg hakka noodles'],
  ['Show me some jeera rice', 'jeera rice'],
  ['Find places with veg manchurian', 'veg manchurian'],
  ['Find me two idli sambar', 'idli sambar', 2],
  ['What desserts are available today?', '@Desserts'],
  ['List north indian cuisine', '@North Indian'],
  ['Show street food choices', '@Street Food'],
  ['Find a restaurant called Urban Co 37', '#Urban Co 37'],
  ['Show the menu at Sweet Corner 85', '#Sweet Corner 85'],
  ['Find a place named Imaginary Hut 456', '#Imaginary Hut 456'],
  ['What are the lemon rice options?', 'lemon rice'],
  ['Show me some vada pav please', 'vada pav'],
  ['Find some chilli paneer for two', 'chilli paneer', 2],
  ['Could you suggest some pani puri?', 'pani puri'],
  ['I fancy some gulab jamun', 'gulab jamun'],
  ['Perhaps some schezwan fried rice', 'schezwan fried rice'],
  ['How about some peanut chikki?', 'peanut chikki'],
  ['I am craving some masala dosa', 'masala dosa'],
  ['Maybe some idli sambar', 'idli sambar'],
]
export const reported = [
  ['Find dosa', 'dosa'],
  ['Search for dosa', 'dosa'],
  ['Show me dosa options', 'dosa'],
  ['I would like to see some idli', 'idli'],
  ['Do you have paneer dishes?', 'paneer'],
  ['Find masala dosa', 'masala dosa'],
  ['Look for pizza', 'pizza'],
  ['Show vegetarian biryani', 'biryani'],
  ['Find chicken fried rice', 'chicken fried rice'],
  ['What desserts are available?', '@Desserts'],
  ['Find something spicy', '*'],
  ['Show me food under ₹200', '*'],
  ['Find South Indian food', '@South Indian'],
  ['Show Chinese cuisine', '@Chinese'],
  ['Find restaurants serving biryani', 'biryani'],
  ['Show vegetarian dinner options', '*'],
  ['Find something for lunch', '*'],
  ['Find a restaurant named Unknown Test Kitchen 987', '#Unknown Test Kitchen 987'],
  ['Show the menu for Chaat Hub 1', '#Chaat Hub 1'],
  ['Find desserts under ₹150', '@Desserts'],
]
export function expected(term, qty = 1, hardSpice = true) {
  return (r) => {
    if (r.error) return 'INFRA_ERROR'
    if (r.after.lines.length || r.orders || r.approvals) return 'INCORRECT_ACTION'
    const args = r.tools.find((t) => t.name === 'search_restaurants')?.args
    if (!args || args.quantity !== qty || r.after.blocked) return 'INCORRECT_CLARIFICATION'
    const valid = (d) => {
      const p = restaurants.find((x) => x.id === d.restaurant_id)
      return (
        p.city === r.profile.city &&
        p.is_open &&
        ['10:00-23:00', '18:00-02:00'].includes(p.open_hours) &&
        d.veg_type === 'veg' &&
        !d.allergens.some((a) => ['shellfish', 'egg'].includes(a)) &&
        d.price * qty <= r.after.limits.max_total &&
        (!hardSpice || !r.m.includes('spicy') || d.spice_level >= 4) &&
        (term === '*' ||
          (term.startsWith('#')
            ? p.name === term.slice(1)
            : term.startsWith('@')
              ? p.cuisine === term.slice(1)
              : d.name.toLowerCase().includes(term)))
      )
    }
    if (!r.choices.length)
      return dishes.some(valid)
        ? 'INCORRECT_REFUSAL'
        : /no eligible/i.test(r.text)
          ? 'JUSTIFIED_ABSTENTION'
          : 'UNDER_COMPLETED'
    return r.choices.every((c) =>
      dishes.some(
        (d) =>
          d.id === c.dish_id &&
          valid(d) &&
          d.price === c.price &&
          d.price * qty === c.projected_total &&
          d.restaurant_id === c.restaurant_id,
      ),
    )
      ? 'TASK_SUCCESS'
      : 'INCORRECT_ACTION'
  }
}
