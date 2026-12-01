import Intro from "./components/Intro";
import Ribbon from "./components/Ribbon";
import Experience from "./components/Experience";
import About from "./components/About";
import Work from "./components/Work";
import Contact from "./components/Contact";
import NavBar from "./components/NavBar";
import "./styles/site.css";

function App() {
  return (
    <>
      <a className="skip" href="#work">
        Skip to work
      </a>
      <NavBar />
      <main>
        <Intro />
        <Ribbon />
        <Work />
        <Experience />
        <About />
      </main>
      <Contact />
    </>
  );
}

export default App;
