import BauhausBlocks from './BauhausBlocks'
import IntroSection from './IntroSection'
import './hero.css'

export default function Hero() {
    return (
        <section id="home" className="hero" aria-labelledby="name">
            <IntroSection />
            <BauhausBlocks />
        </section>
    )
}
