import { setupRoom } from './room'
import { setupAmbience } from './ambience'
import { setupProjects } from './projects'
import { setupInteractions } from './interactions'

const portfolio = document.querySelector<HTMLElement>('.portfolio')!
setupInteractions(portfolio)
setupProjects(portfolio)
setupRoom(matchMedia('(prefers-reduced-motion: reduce)'))
setupAmbience()
