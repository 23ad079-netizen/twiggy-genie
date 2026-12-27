import React, { useState } from 'react'
import { Diet, ProfileInput } from '@twiggy/contracts'
const cities = {
  Bengaluru: [13.04221, 77.61355],
  Chennai: [13.0827, 80.2707],
  Delhi: [28.6139, 77.209],
  Hyderabad: [17.385, 78.4867],
  Mumbai: [19.076, 72.8777],
  Pune: [18.5204, 73.8567],
}
export const brand = (
  <div className="brand">
    <span className="spark">✦</span>Twiggy <em>Genie</em>
  </div>
)
export function Form({ profile, submit, busy, error, close }) {
  const [join, set] = useState(false)
  const fields = join || profile
  function save(e) {
    e.preventDefault()
    const d = Object.fromEntries(new FormData(e.currentTarget))
    let p
    if (fields)
      p = ProfileInput.parse({
        city: d.city,
        lat: +d.lat,
        lng: +d.lng,
        address: d.address.trim(),
        diet: d.diet,
        budget: +d.budget,
        allergens: d.allergens
          .split(',')
          .map((x) => x.trim())
          .filter(Boolean),
        ...(profile ? { memory_enabled: Boolean(d.memory_enabled) } : {}),
      })
    submit(
      profile ? 'profile' : join ? 'signup' : 'login',
      profile
        ? { ...p, revision: profile.revision }
        : { email: d.email, password: d.password, profile: p },
    )
  }
  return (
    <form onSubmit={save} className="form">
      <small>{profile ? 'YOUR SETTINGS' : 'YOUR TABLE AWAITS'}</small>
      <h1>{profile ? 'Delivery profile' : join ? 'Create your account' : 'Welcome back'}</h1>
      {!profile && (
        <React.Fragment>
          <label>
            Email
            <input
              name="email"
              type="email"
              required
              autoComplete="email"
              placeholder="you@example.com"
            />
          </label>
          <label>
            Password
            <input
              name="password"
              type="password"
              minLength={join ? 12 : 1}
              maxLength={256}
              pattern=".*\S.*"
              autoComplete={join ? 'new-password' : 'current-password'}
              required
              placeholder={join ? 'At least 12 characters' : 'Enter password'}
            />
          </label>
        </React.Fragment>
      )}
      {fields && (
        <React.Fragment>
          <div className="pair">
            <label>
              City
              <select
                name="city"
                defaultValue={profile?.city}
                onChange={(e) => {
                  const f = e.target.form.elements
                  ;[f.lat.value, f.lng.value] = cities[e.target.value]
                }}
              >
                {Object.keys(cities).map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
            <label>
              Diet
              <select name="diet" defaultValue={profile?.diet}>
                {Diet.options.map((x, i) => (
                  <option key={x} value={x}>
                    {['Vegetarian', 'Jain', 'Eggetarian', 'Non-vegetarian'][i]}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label>
            Delivery address
            <input
              name="address"
              pattern=".*\S.*"
              defaultValue={profile?.address}
              required
              placeholder="Flat, street and neighbourhood"
            />
          </label>
          <details>
            <summary>Delivery pin • check or adjust coordinates</summary>
            <div className="pair">
              {['lat', 'lng'].map((k, i) => (
                <label key={k}>
                  {i ? 'Longitude' : 'Latitude'}
                  <input
                    name={k}
                    type="number"
                    required
                    min={i ? -180 : -90}
                    max={i ? 180 : 90}
                    step="any"
                    defaultValue={profile?.[k] ?? cities.Bengaluru[i]}
                  />
                </label>
              ))}
            </div>
          </details>
          <label>
            Allergies & exclusions <span>comma separated</span>
            <input
              name="allergens"
              placeholder="e.g. peanut, dairy"
              defaultValue={profile?.allergens.join(', ')}
            />
          </label>
          <label>
            Maximum per order (₹)
            <input
              type="number"
              min="0"
              max="21474836.47"
              step=".01"
              required
              name="budget"
              defaultValue={profile?.budget ?? 500}
            />
          </label>
          {profile && (
            <label>
              <input
                name="memory_enabled"
                type="checkbox"
                defaultChecked={Boolean(profile.memory_enabled)}
              />{' '}
              Remember my usual delivered order (opt-in preference memory)
            </label>
          )}
        </React.Fragment>
      )}
      {error && <p role="alert">{error}</p>}
      <button type="submit" className="primary" disabled={busy}>
        {busy ? 'Please wait…' : profile ? 'Save changes' : join ? 'Create account' : 'Sign in'} →
      </button>
      <button disabled={busy} type="button" onClick={profile ? close : () => set(!join)}>
        {profile
          ? 'Back to chat'
          : join
            ? 'Already registered? Sign in'
            : 'New here? Create account'}
      </button>
    </form>
  )
}
export function Welcome(props) {
  return (
    <main className="welcome">
      <section className="poster">
        {brand}
        <div>
          <small>THE FOOD ASSISTANT</small>
          <h1>
            Good food,
            <br />
            just <i>ask.</i>
          </h1>
          <p>From a craving to your cart, in one conversation.</p>
        </div>
        <img src="/plate.svg" alt="Crisp dosa with chutneys on a green plate" />
        <b>01 / South Indian · Masala dosa</b>
      </section>
      <section className="signin">
        <Form {...props} />
      </section>
    </main>
  )
}
