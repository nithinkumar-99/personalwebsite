export const github = "nithinkumar-99";

export const links = {
  github: `https://github.com/${github}`,
  linkedin: "https://www.linkedin.com/in/nithin-kumar-ailineni",
  medium: "https://medium.com/@nithin-kumar",
  email: "mailto:nithin951999@gmail.com",
  resume: "/Nithin_Kumar_Resume.pdf",
};

export const stack = ["TypeScript", "React", "Tailwind CSS", "Vite"];

// Projects with a screenshot. These fill the carousel.
export const spotlight = [
  {
    title: "all roads lead to a hospital",
    desc: "Every road in India on OpenStreetMap, coloured by the driving time to the nearest district, sub-district or medical college hospital.",
    techStack: "OPENSTREETMAP, WORLDPOP, PYTHON, REACT",
    link: "https://github.com/nithinkumar-99/personalwebsite/tree/main/scripts/hospitals",
    open: "/roads",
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
  {
    title: "united trip planner",
    desc: "A conversational trip planner for United Airlines. Describe the trip you want and it suggests three flights, without asking for a destination first.",
    techStack: "TYPESCRIPT, REACT, TAILWIND CSS, SUPABASE, OPENAI",
    link: "https://github.com/dg3496/united-trip-planner",
    open: "https://united-trip-planner.vercel.app",
    image: "/assets/united-trip-planner.png",
  },
];

// Repositories listed here are skipped in the grid, because they already
// appear in the carousel. Use the "owner/name" form.
export const spotlightRepos = ["dg3496/united-trip-planner"];

// Art for the "/ art" section and the /art gallery page. Put the image
// files in public/assets/art and list them here, for example:
//   { src: "/assets/art/harbour.jpg", title: "harbour" }
// The first six show on the home page and the gallery shows all of them.
// The section and its nav links stay hidden while this list is empty.
export const art = [];

// One or two sentences shown under the art heading. Optional.
export const artIntro = "";

export const experience = {
  ElevenLabs: {
    jobTitle: "Partnerships and Product, Impact @",
    duration: "2026 - PRESENT",
    desc: [
      "Partnerships and product for the Impact Program, based in New York.",
      "The program gives free and discounted voice AI to nonprofits, educators, and organizations in education, healthcare, and culture.",
    ],
  },
  Sarvam: {
    jobTitle: "Building AI for India @",
    duration: "SUMMER 2025",
    desc: [
      "A summer in Bengaluru working on sovereign language technology for India.",
    ],
  },
  MSD: {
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
