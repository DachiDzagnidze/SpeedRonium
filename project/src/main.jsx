import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './phone.css'
import App from './App.jsx'
import Crash from './components/errors/Crash.jsx'
import NotFound from './components/errors/NotFound.jsx'
import { watchKeyboard } from './utils/phone.js'

watchKeyboard()

// Texts of the game cannot be copied or dragged out. The boxes a player types in work as usual.
const typing = (e) => e.target instanceof Element && e.target.closest('input, textarea')
for (const type of ['copy', 'cut', 'dragstart', 'selectstart']) {
  document.addEventListener(type, (e) => { if (!typing(e)) e.preventDefault() })
}

const { boot } = window // the loading screen in index.html
boot?.step(0.7)

// The whole game lives at one address. Anything else is a wrong turn.
const lost = window.location.pathname.replace(/index\.html$/, '') !== import.meta.env.BASE_URL

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Crash>{lost ? <NotFound /> : <App />}</Crash>
  </StrictMode>,
)

// The curtain opens once the letters have arrived and the first picture is on the screen.
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const fonts = ['24px "Jersey 10"', '24px "Jersey 15"']
async function lettersReady() {
  // The style sheet with the fonts comes in its own time, and until then there is nothing to load.
  for (let tries = 0; tries < 40 && !document.fonts.size; tries++) await wait(60)
  await Promise.all(fonts.map((font) => document.fonts.load(font)))
}
Promise.race([lettersReady().catch(() => {}), wait(2500)])
  .then(() => {
    boot?.step(0.9)
    // A tab in the background paints no frames, so do not wait for one forever.
    return Promise.race([new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))), wait(400)])
  })
  .then(() => boot?.done())
