import { setupRoom } from './room'
import { setupAmbience } from './ambience'
import { setupProjects } from './projects'
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const closeProject = setupProjects(reduced)
setupRoom(reduced)
setupAmbience(document.querySelector('.sound')!)
document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') closeProject()
})
