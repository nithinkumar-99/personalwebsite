export const github = "nithinkumar-99";

export const links = {
  github: `https://github.com/${github}`,
  linkedin: "https://www.linkedin.com/in/nithin-kumar-ailineni",
  medium: "https://medium.com/@nithin-kumar",
  email: "mailto:nithin951999@gmail.com",
  resume: "/Nithin_Kumar_Resume.pdf",
};

// Shown in the about section: a tool, and what it is for.
export const stack = [
  { name: "ElevenAgents", use: "voice agents" },
  { name: "Claude Code + Cursor", use: "coding with agents" },
  { name: "React", use: "web apps" },
  { name: "Supabase", use: "databases and backends" },
  { name: "OpenStreetMap", use: "mapping every road in India" },
  { name: "p5.js", use: "generative art" },
];

// Projects with a screenshot. These fill the carousel.
export const spotlight = [
  {
    title: "united trip planner",
    desc: "A conversational trip planner for United Airlines. Describe the trip you want and it suggests three flights, without asking for a destination first.",
    techStack: "TYPESCRIPT, REACT, TAILWIND CSS, SUPABASE, OPENAI",
    link: "https://github.com/nithinkumar-99/united-trip-planner",
    open: "https://united-trip-planner.vercel.app",
    image: "/assets/united-trip-planner.png",
  },
  {
    title: "all roads lead to india",
    desc: "Every highway on the Indian mainland, redrawn as the path people actually take. Pick a city and the country gathers into a tree of routes.",
    techStack: "JAVASCRIPT, OPENSTREETMAP, WORLDPOP",
    link: "https://github.com/nithinkumar-99/all-roads-lead-to-india",
    open: "https://nithinkumar-99.github.io/all-roads-lead-to-india/",
    image: "/assets/all-roads-lead-to-india.png",
  },
  {
    title: "all roads lead to a hospital",
    desc: "Every road in India on OpenStreetMap, coloured by the driving time to the nearest district, sub-district or medical college hospital.",
    techStack: "OPENSTREETMAP, WORLDPOP, PYTHON, REACT",
    link: "https://github.com/nithinkumar-99/all-roads-lead-to-a-hospital",
    open: "https://nithinkumar-99.github.io/all-roads-lead-to-a-hospital/",
    image: "/assets/all-roads-lead-to-a-hospital.png",
  },
  {
    title: "who can talk to AI?",
    desc: "A map of India's 640 districts showing whose mother tongue is on the language lists of seven speech models, counted from the 2011 Census.",
    techStack: "CENSUS OF INDIA 2011, PYTHON, REACT, SVG",
    link: "https://github.com/nithinkumar-99/personalwebsite/tree/main/scripts/voices",
    open: "/voices",
    image: "/assets/who-can-talk-to-ai.png",
  },
];

// Repositories listed here are skipped in the grid, because they already
// appear in the carousel. Use the "owner/name" form.
export const spotlightRepos = [
  "nithinkumar-99/all-roads-lead-to-india",
  "nithinkumar-99/all-roads-lead-to-a-hospital",
  "dg3496/united-trip-planner",
];

// Live sketches for the "/ art" section and the /art gallery page, drawn
// with p5.js. The code for each one is in src/sketches, under the same id.
// `caption` shows on the home page and `note` on the gallery page.
export const sketches = [
  {
    id: "snowflake",
    title: "snowflake",
    caption: "I've always loved snowflakes. This one grows on a hex grid.",
    note: "Clifford Reiter's 2005 crystal model. Each cell holds a bit of water and freezes past a threshold; vapor diffuses, so the tips pull ahead into arms. I nudge the freezing rate as it grows, so every click is a different flake.",
  },
  {
    id: "mandelbrot",
    title: "mandelbrot",
    caption: "The Mandelbrot set, forever into the edge. Click to dive.",
    note: "z² + c on a fragment shader, one color per pixel per frame. Click anywhere to dive. If you hit empty space I walk you to the nearest interesting edge, otherwise it's just black.",
  },
  {
    id: "blossom",
    title: "blossom",
    caption: "A recursive tree. Click for another one.",
    note: "Same idea as the old Processing tree demos: a branch runs a short way, then splits into a leader and a side shoot or two, thinner each time. Flowers show up where the wood gets thin.",
  },
];

// Images for the same section, shown under the sketches. Put the files in
// public/assets/art and list them here, for example:
//   { src: "/assets/art/harbour.jpg", title: "harbour" }
// The first six show on the home page and the gallery shows all of them.
export const art = [];

// One or two sentences shown under the art heading. Optional.
export const artIntro =
  "A few p5.js sketches I've been playing with. Click one to remake it.";

export const experience = {
  ElevenLabs: {
    jobTitle: "Deployments, Product and Partnerships @",
    duration: "2026",
    desc: [
      "Deployments, product, and partnerships at ElevenLabs, based in New York.",
    ],
  },
  Sarvam: {
    jobTitle: "Building AI for India @",
    duration: "SUMMER 2025",
    desc: [
      "A summer in Bengaluru working on sovereign language technology for India.",
    ],
  },
  "Merck (MSD)": {
    jobTitle: "New Products and Access @",
    duration: "2023 - 2025",
    desc: [
      "New Products and Access, 2024 to 2025: new product launches, and the access work around them.",
      "Strategy and Operations, 2023 to 2024: senior manager in the managing director's office in Mumbai.",
    ],
  },
  Stellaris: {
    jobTitle: "Investment Team @",
    company: "Stellaris Venture Partners",
    duration: "2022 - 2023",
    desc: [
      "Seed to Series A investing, based in Bengaluru.",
      "Covered financial services, healthcare, mobility, and consumer.",
    ],
  },
  BCG: {
    jobTitle: "Associate @",
    company: "Boston Consulting Group",
    duration: "2020 - 2022",
    desc: [
      "Based in Mumbai.",
      "Worked across healthcare, principal investing, the public sector, and consumer goods.",
    ],
  },
};
