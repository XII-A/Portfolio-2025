import { setupRoom } from './room'
import { setupAmbience } from './ambience'
import { setupProjects } from './projects'
import { setupInteractions } from './interactions'

const portfolio = document.querySelector<HTMLElement>('.portfolio')!
setupInteractions(portfolio)
setupProjects(portfolio)
const setBreeze = setupAmbience()
setupRoom(matchMedia('(prefers-reduced-motion: reduce)'), setBreeze)
