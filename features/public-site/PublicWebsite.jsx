import { usePublicSiteEffects } from "./LegacyPublicWebsite.jsx";
import Navigation from "../../components/navigation/Navigation.jsx";
import Hero from "../../components/hero/Hero.jsx";
import About from "../../components/sections/About.jsx";
import Amenities from "../../components/sections/Amenities.jsx";
import Projects from "../../components/sections/Projects.jsx";
import Process from "../../components/sections/Process.jsx";
import WhyUs from "../../components/sections/WhyUs.jsx";
import Partner from "../../components/sections/Partner.jsx";
import Testimonials from "../../components/sections/Testimonials.jsx";
import Contact from "../../components/contact/Contact.jsx";
import Footer from "../../components/footer/Footer.jsx";

export default function PublicWebsite() {
  usePublicSiteEffects();

  return (
    <div className="jit-root antialiased">
      <Navigation />
      <Hero />
      <About />
      <Amenities />
      <Projects />
      <Process />
      <WhyUs />
      <Partner />
      <Testimonials />
      <Contact />
      <Footer />
    </div>
  );
}
