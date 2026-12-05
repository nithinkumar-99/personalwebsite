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

// Live sketches for the "/ art" section and the /art gallery page, drawn
// with p5.js. The code for each one is in src/sketches, under the same id.
// `caption` shows on the home page and `note` on the gallery page.
export const sketches = [
  {
    id: "snowflake",
    title: "snowflake",
    caption: "Ice growing on a hexagonal grid. No two come out the same.",
    note: "Each cell of a hexagonal grid holds some water and freezes once it holds enough. Water drifts between cells, so the tips reach fresh vapor first and run ahead as arms. The freezing rate changes a few times while a flake grows, which is why no two match. The model is Clifford Reiter's, from 2005.",
  },
  {
    id: "mandelbrot",
    title: "mandelbrot",
    caption: "A dive into the edge of the Mandelbrot set.",
    note: "Every pixel is a number c. The color is how many times z² + c can be repeated before z gets large. The count runs on the graphics card, once per pixel, every frame. Click a spot to dive there.",
  },
  {
    id: "blossom",
    title: "blossom",
    caption: "A branch that grows and flowers differently each time.",
    note: "One rule, repeated: a branch runs a short way, then splits into a leader and a side shoot or two, each thinner and shorter. The angles and lengths are random, and flowers open where the wood is thin.",
  },
];

// Images for the same section, shown under the sketches. Put the files in
// public/assets/art and list them here, for example:
//   { src: "/assets/art/harbour.jpg", title: "harbour" }
// The first six show on the home page and the gallery shows all of them.
export const art = [];

// One or two sentences shown under the art heading. Optional.
export const artIntro =
  "Three sketches drawn live in your browser with p5.js. Click one to change it.";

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
