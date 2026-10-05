import AboutMe from './About/AboutMe'
import ContactFooter from './Contact/ContactFooter'
import Hero from './Hero/Hero'
import NavBar from './NavBar/NavBar'
import SkillsSection from './Skills/SkillsSection'
import WorkExperience from './WorkExperience/WorkExperience'

export function PortfolioPage() {
    return (
        <div className="bg-primary border-secondary grid min-h-screen grid-cols-6 p-0 md:mx-[30px] md:border-x">
            <NavBar />
            <Hero />
            <AboutMe />
            <SkillsSection />
            <WorkExperience />
            <ContactFooter />
        </div>
    )
}
