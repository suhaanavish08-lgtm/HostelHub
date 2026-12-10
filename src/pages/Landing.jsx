// The public home page, built from the landing sections.
import Navbar from '../components/landing/Navbar'
import Hero from '../components/landing/Hero'
import { Features, About, HowItWorks } from '../components/landing/Sections'
import Contact from '../components/landing/Contact'
import Footer from '../components/landing/Footer'

export default function Landing() {
  return (
    <>
      <Navbar />
      <main>
        <Hero />
        <Features />
        <About />
        <HowItWorks />
        <Contact />
      </main>
      <Footer />
    </>
  )
}
