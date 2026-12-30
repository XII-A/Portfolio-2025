import { setupRoom } from './room'
import { setupAmbience } from './ambience'
import { setupProjects } from './projects'

setupProjects()
setupRoom(matchMedia('(prefers-reduced-motion: reduce)'))
setupAmbience()
