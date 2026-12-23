import { links, spotlight } from "./site";

// Questions offered before a visitor types anything.
export const questions = [
  "What did you do at ElevenLabs?",
  "Show me something you built",
  "What did you do before the MBA?",
];

const project = (title) => {
  const { image, open } = spotlight.find((item) => item.title === title);
  return { title, image, href: open };
};
const resume = { title: "resume", href: links.resume };

// Sample answers, used until the chat is connected to a live agent. The
// first entry whose pattern matches the question wins.
const answers = [
  {
    match: /resume|contact|email|hir(e|ing)|reach|linkedin/i,
    text: "LinkedIn is the quickest way to reach me. My resume is here too.",
    cards: [{ title: "linkedin", href: links.linkedin }, resume],
  },
  {
    match: /before|bcg|consult|msd|merck|stellaris|sarvam|venture|career/i,
    text: "I studied at IIT Bombay, then joined BCG in Mumbai for two years. After that I was at Stellaris, investing from seed to Series A, and at MSD, launching new medicines and working on access to them. I spent the summer before Columbia at Sarvam, building AI for India.",
    cards: [resume],
  },
  {
    match: /eleven|voice|agent|deploy/i,
    text: "I was a deployment strategist. I owned more than ten voice agent deployments for nonprofits, end to end, and built the tooling and evals for them. I also worked on the new healthcare vertical, with agent demos, paid pilots and system integrators.",
    cards: [resume],
  },
  {
    match: /buil[dt]|project|show|map|road|trip|code|software/i,
    text: "Two of these are maps. One redraws every highway on the Indian mainland as the path people actually take. The other colours every road by the drive to the nearest hospital. The third is a trip planner that suggests three flights without asking where you want to go first.",
    cards: [
      project("all roads lead to india"),
      project("all roads lead to a hospital"),
      project("united trip planner"),
    ],
  },
  {
    match: /\bart\b|sketch|draw|snowflake|mandelbrot/i,
    text: "I write small p5.js sketches: a snowflake that grows on a hex grid, a Mandelbrot dive and a recursive tree. Click one to remake it.",
    cards: [{ title: "art", href: "/art" }],
  },
];

const fallback = {
  text: "This draft only knows a few sample answers. Try one of the questions below.",
  cards: [],
};

export const answerFor = (question) =>
  answers.find(({ match }) => match.test(question)) || fallback;
