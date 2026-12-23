import { links, spotlight } from "./site";

// The live agent that answers. Without an id, the chat uses the sample
// answers at the end of this file. The id is public; it is not a key.
export const agentId = import.meta.env.VITE_ELEVENLABS_AGENT_ID;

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

// Cards the agent can put next to a reply. The ids are part of the agent's
// show_work tool, so change them in agent/agent.json too.
export const cards = {
  "roads-to-india": project("all roads lead to india"),
  "roads-to-hospitals": project("all roads lead to a hospital"),
  "trip-planner": project("united trip planner"),
  "who-can-talk-to-ai": project("who can talk to AI?"),
  art: { title: "art", href: "/art" },
  resume: { title: "resume", href: links.resume },
  linkedin: { title: "linkedin", href: links.linkedin },
};

// The first entry whose pattern matches the question wins.
const samples = [
  {
    match: /resume|contact|email|hir(e|ing)|reach|linkedin/i,
    text: "LinkedIn is the quickest way to reach me. My resume is here too.",
    cards: ["linkedin", "resume"],
  },
  {
    match: /before|bcg|consult|msd|merck|stellaris|sarvam|venture|career/i,
    text: "I got my technical foundation at IIT Bombay, then joined BCG in Mumbai. After that I was at Stellaris Venture Partners, investing from seed to Series A, and at Merck, launching new medicines and working on access to them. I spent the summer before Columbia at Sarvam AI.",
    cards: ["resume"],
  },
  {
    match: /eleven|voice|agent|deploy/i,
    text: "I was a deployment strategist. I owned more than ten voice agent deployments for nonprofits, end to end, and built the tooling and evals for them. I also worked on the new healthcare vertical, with agent demos, paid pilots and system integrators.",
    cards: ["resume"],
  },
  {
    match: /buil[dt]|project|show|map|road|trip|code|software/i,
    text: "Two of these are maps. One redraws every highway on the Indian mainland as the path people actually take. The other colours every road by the drive to the nearest hospital. The third is a trip planner that suggests three flights without asking where you want to go first.",
    cards: ["roads-to-india", "roads-to-hospitals", "trip-planner"],
  },
  {
    match: /\bart\b|sketch|draw|snowflake|mandelbrot/i,
    text: "I write small p5.js sketches: a snowflake that grows on a hex grid, a Mandelbrot dive and a recursive tree. Click one to remake it.",
    cards: ["art"],
  },
];

const fallback = {
  text: "This draft only knows a few sample answers. Try one of the questions below.",
  cards: [],
};

export const sampleFor = (question) =>
  samples.find(({ match }) => match.test(question)) || fallback;
