import { links, spotlight } from "./site";

// The ElevenLabs agent that answers. The id is public; it is not a key. The
// agent only accepts visitors from the hosts on its allowlist. Set
// VITE_ELEVENLABS_AGENT_ID to use another agent, or set it to nothing to use
// the sample answers at the end of this file.
export const agentId =
  import.meta.env.VITE_ELEVENLABS_AGENT_ID ??
  "agent_3601majn52yve1w8qc2x83ad9939";

// The AI's name and the lines about it, shown under the orb. The agent is told
// its name in ElevenLabs too, as "Jarvis" so that its voice says a word.
export const name = "JARVIS";
export const tagline = [
  "Preempting my version of JARVIS. Surreal to see sci-fi becoming real-time.",
  "Did y'all know JARVIS is an acronym for Just A Rather Very Intelligent System?",
];

// Questions offered before a visitor types anything.
export const questions = [
  "What movies do you love?",
  "Top accomplishments?",
  "Show me something you built",
];

const project = (title) => {
  const { image, open } = spotlight.find((item) => item.title === title);
  return { title, image, href: open };
};

// Links shown with a reply that names them. The agent is told to use these
// names, so a renamed project has to change in its prompt too.
const cards = [
  { match: /lead to india/i, ...project("all roads lead to india") },
  { match: /lead to a hospital/i, ...project("all roads lead to a hospital") },
  { match: /talk to ai\b/i, ...project("who can talk to AI?") },
  { match: /trip planner/i, ...project("united trip planner") },
  { match: /sketch|snowflake|mandelbrot/i, title: "My sketches", href: "/art" },
  { match: /letterboxd/i, title: "My Letterboxd", href: links.letterboxd },
  { match: /r[eé]sum[eé]/i, title: "My resume", href: links.resume },
  { match: /linkedin/i, title: "My LinkedIn", href: links.linkedin },
];

export const cardsFor = (text) =>
  cards.filter(({ match }) => match.test(text)).slice(0, 3);

// The first entry whose pattern matches the question wins.
const samples = [
  {
    match: /movie|film|cinema|watch|letterboxd/i,
    text: "I love world cinema, ranging from Into the Spider-Verse to Stalker to Memories of Murder. In the Mood for Love is up there too. My latest five stars went to The Prestige. The rest is on my Letterboxd.",
  },
  {
    match: /accomplish|achieve|proud/i,
    text: "At Merck I led a team of fifteen that launched five products, and started a platform that helps patients pay for treatment, which won an innovation award. At Stellaris I led about 25 million dollars of investments. At Columbia I'm a Kravis Scholar and co-president of the student government.",
  },
  {
    match: /resume|contact|email|hir(e|ing)|reach|linkedin/i,
    text: "LinkedIn is the quickest way to reach me. My resume is here too.",
  },
  {
    match: /before|bcg|consult|msd|merck|stellaris|sarvam|venture|career/i,
    text: "I got my technical foundation at IIT Bombay, then joined BCG in Mumbai. After that I was at Stellaris Venture Partners, investing from seed to Series A, and at Merck, launching new medicines and working on access to them. I spent the summer before Columbia at Sarvam AI.",
  },
  {
    match: /eleven|voice|agent|deploy/i,
    text: "I was a deployment strategist. I owned more than ten voice agent deployments for nonprofits, end to end, and built the tooling and evals for them. I also worked on the new healthcare vertical, with agent demos, paid pilots and system integrators.",
  },
  {
    match: /buil[dt]|project|show|map|road|trip|code|software/i,
    text: "All roads lead to India redraws every highway on the Indian mainland as the path people actually take. All roads lead to a hospital colours every road by the drive to the nearest one. The United trip planner suggests three flights without asking where you want to go first.",
  },
  {
    match: /\bart\b|sketch|draw|snowflake|mandelbrot/i,
    text: "I write small p5.js sketches: a snowflake that grows on a hex grid, a Mandelbrot dive and a recursive tree. Click one to remake it.",
  },
];

const fallback =
  "This draft only knows a few sample answers. Try one of the questions below.";

export const sampleFor = (question) =>
  samples.find(({ match }) => match.test(question))?.text ?? fallback;
