const frame = document.querySelector('iframe'),
  doc = () => frame.contentDocument
const step = (s) => fetch('/step/' + s, { method: 'POST' })
const delay = (n) => new Promise((r) => setTimeout(r, n))
const find = (s) => doc().querySelector(s)
const btn = (s) =>
  [...doc().querySelectorAll('button')].find((b) => b.textContent.includes(s) && !b.disabled)
async function wait(fn) {
  for (let i = 0; i < 150; i++) {
    if (fn()) return fn()
    await delay(50)
  }
  throw Error('condition')
}
const click = async (s) => (await wait(() => btn(s))).click()
const put = (selector, value) => {
  const e = find(selector)
  Object.getOwnPropertyDescriptor(frame.contentWindow.HTMLInputElement.prototype, 'value').set.call(
    e,
    value,
  )
  e.dispatchEvent(new Event('input', { bubbles: true }))
}
const fill = (n, v) => put('[name="' + n + '"]', v)
const msg = async (s) => {
  put('.composer input', s)
  await delay(50)
  find('.composer').requestSubmit()
  await delay(80)
  await wait(() => btn('Sign out'))
}
const check = (x) => {
  if (!x) throw Error('check')
}
const login = (email) => {
  fill('email', email + '@example.org')
  fill('password', 'local-' + email + '-pass123456')
}
const signup = async (email) => {
  await click('New here')
  await wait(() => find('[name=address]'))
  login(email)
  fill('address', 'Test kitchen')
  fill('budget', '3000')
  await click('Create account')
  await wait(() => find('.composer'))
}
try {
  await wait(() => btn('New here'))
  if (frame.dataset.focus) {
    await step('focus-start')
    await signup('focus')
    await step('focus-signup')
    const show = await wait(() => btn('Show cart'))
    show.focus()
    await step('keyboard-enter')
    await wait(() =>
      find('.bubble:last-of-type')?.textContent.includes(
        'Your cart is empty. What would you like to find?',
      ),
    )
    check(doc().activeElement === find('.composer input'))
    check(!find('aside').textContent.includes('EMPTY_CART') && !btn('Review order'))
    await step('focus-reply')
    frame.width = '375'
    await wait(() => find('button.mobile').offsetWidth)
    const trigger = find('button.mobile')
    trigger.focus()
    await step('keyboard-enter')
    await wait(() => doc().activeElement === find('.rail button.mobile'))
    await step('keyboard-enter')
    await wait(() => doc().activeElement === trigger)
    await click('Sign out')
    await wait(() => find('[name=email]'))
    await step('passed')
  } else {
    await step('welcome')
    await step('signup')
    await signup('first')
    await step('profile')
    await click('Profile')
    await wait(() => find('[name=address]'))
    fill('address', 'Test kitchen 2')
    await click('Save changes')
    await wait(() => find('.composer'))
    await step('keyboard')
    const input = find('.composer input')
    input.focus()
    check(doc().activeElement === input && input.getAttribute('aria-label'))
    check(doc().documentElement.scrollWidth <= 1180)
    await step('keyboard-tab')
    await delay(90)
    check(doc().activeElement !== input)
    await msg('order something')
    await wait(() => find('.bubble:last-of-type')?.textContent.includes('Which dish'))
    await step('clarified')
    await msg('add Mysore Masala Dosa from R001')
    await wait(() => find('.item'))
    check(find('aside').textContent.includes('<img') && !find('aside img'))
    check(find('.trace').textContent.includes('add_to_cart'))
    await step('safe-text-and-activity')
    await click('+')
    await wait(() => find('.item p').textContent.includes('2 ×'))
    await step('quantity')
    await click('Swap')
    await wait(() => find('.option') && btn('Sign out'))
    find('.option').click()
    await wait(() => btn('Remove') && !find('.option'))
    await step('swap')
    await click('Remove')
    await wait(() => find('.empty') && btn('Sign out'))
    await step('review')
    await msg('order Mysore Masala Dosa from R001')
    await wait(() => btn('Confirm order'))
    await step('second-tab')
    const other = document.createElement('iframe')
    other.src = '/deep'
    document.body.append(other)
    const peer = () => other.contentDocument
    await wait(() => peer()?.querySelector('.composer'))
    const previous = doc()
    const peerInput = peer().querySelector('.composer input')
    Object.getOwnPropertyDescriptor(
      other.contentWindow.HTMLInputElement.prototype,
      'value',
    ).set.call(peerInput, 'no')
    peerInput.dispatchEvent(new Event('input', { bubbles: true }))
    await delay(80)
    peer().querySelector('.composer').requestSubmit()
    await wait(() => doc() !== previous && btn('Review order'))
    check(!btn('Confirm order'))
    other.remove()
    await click('Review order')
    const approve = await wait(() => btn('Confirm order'))
    check(find('aside').textContent.includes('Test kitchen 2'))
    check(approve.textContent.includes('343'))
    await step('approve')
    approve.click()
    approve.click()
    await wait(() => btn('Cancel order'))
    await step('placed')
    await delay(3800)
    await click('Cancel order')
    await wait(() => find('.tracking').textContent.includes('CANCELLED'))
    await step('cancelled')
    frame.contentWindow.location.reload()
    await delay(400)
    await wait(() => find('.tracking')?.textContent.includes('CANCELLED'))
    frame.width = '375'
    await delay(200)
    check(doc().documentElement.scrollWidth <= 375)
    await click('Cart ·')
    await wait(() => find('.rail.visible'))
    await click('Back to chat')
    await step('mobile')
    await msg('order six Mysore Masala Dosa from R001')
    await click('Approve step 1')
    await wait(() => btn('Final approval'))
    await step('mobile-review')
    await step('cut')
    await click('Final approval')
    await wait(() => find('[role=alert]') && find('.tracking')?.textContent.includes('PLACED'))
    await step('recovered')
    await click('Sign out')
    await wait(() => find('[name=email]'))
    check((await fetch('/api/cart')).status === 401)
    await signup('second')
    check(!find('.tracking') && !find('.bubble') && find('.empty'))
    await step('isolated')
    await click('Sign out')
    await wait(() => find('[name=email]'))
    login('first')
    await click('Sign in')
    await wait(() => find('.tracking'))
    await step('passed')
  }
} catch {
  const t = find('[role=alert]')?.textContent ?? ''
  await step(
    'failure-line-' + (find('aside')?.textContent.includes('Review order') ? 'review' : 'other'),
  )
  const code = t.split('Refresh')[0].trim()
  if (/^[a-z ]{1,40}$/i.test(code)) await step(code.replaceAll(' ', '-'))
  if (/^[a-z ]{1,40}$/i.test(t)) await step(t.replaceAll(' ', '-'))
  await step('failed')
}
