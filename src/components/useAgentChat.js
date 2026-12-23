import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { agentId, cards, sampleFor } from "../data/chat";

const WORD_MS = 65; // pace of a typed reply
const SPOKEN_WORD_MS = 300; // roughly the pace of speech
const PATIENCE_MS = 20000;

const OFFLINE =
  "I can't connect right now. My resume and LinkedIn are at the top of the page.";
const MIC_BLOCKED =
  "Your browser is blocking the microphone. Allow it for this site to talk, or type instead.";

export const wordsIn = (text) => text.split(/\s+/).filter(Boolean);

// A reply is { text, shown, cards, ended }. `text` is what has arrived and
// `shown` is how many of its words are on screen, so every reply is revealed
// at an even pace however it arrives.
const newReply = { role: "agent", text: "", shown: 0, cards: [], ended: false };

export const isWriting = (message) =>
  message?.role === "agent" &&
  (!message.ended || message.shown < wordsIn(message.text).length);

const reducer = (messages, action) => {
  const last = messages[messages.length - 1];
  const change = (part) => [...messages.slice(0, -1), { ...last, ...part }];
  const open = last?.role === "agent" && !last.ended;
  // Puts a part on the open reply, or starts a reply with it.
  const put = (part) =>
    open ? change(part) : [...messages, { ...newReply, ...part }];

  switch (action.type) {
    case "visitor": {
      // An answer that never came would otherwise wait above the new question.
      const kept = open && !last.text && !last.cards.length
        ? messages.slice(0, -1)
        : messages.map((m) => (m === last && open ? { ...m, ended: true } : m));
      return [...kept, { role: "visitor", text: action.text }, newReply];
    }
    case "part":
      return put({ text: (open ? last.text : "") + action.text });
    case "reply":
      // The full text of a reply whose parts may already be here.
      return put({ text: action.text, ended: true });
    case "corrected":
      // The visitor spoke over the reply. Keep the words that were said.
      return last?.role === "agent"
        ? change({
            text: action.text,
            shown: Math.min(last.shown, wordsIn(action.text).length),
            ended: true,
          })
        : messages;
    case "cards":
      return last?.role === "agent"
        ? change({ cards: [...new Set([...last.cards, ...action.ids])] })
        : put({ cards: action.ids });
    case "word":
      return change({ shown: last.shown + 1 });
    case "failed":
      return open && !last.text
        ? change({ text: OFFLINE, cards: ["resume", "linkedin"], ended: true })
        : open
          ? change({ ended: true })
          : messages;
    default:
      return messages;
  }
};

// Holds the conversation and, when there is an agent id, its connection to
// ElevenLabs. Typing opens a text-only session, which never touches the
// microphone. Talking replaces it with a voice session.
export default function useAgentChat() {
  const [messages, dispatch] = useReducer(reducer, []);
  const [voice, setVoice] = useState("off"); // off, connecting, listening, speaking
  const [muted, setMuted] = useState(false);
  const [notice, setNotice] = useState("");

  const session = useRef(null); // { spoken, ready, conversation }
  const history = useRef(messages);
  const lastWordAt = useRef(-Infinity);

  const last = messages[messages.length - 1];
  const busy = isWriting(last);
  const wordsLeft = last?.role === "agent" && last.shown < wordsIn(last.text).length;

  useEffect(() => {
    history.current = messages;
  }, [messages]);

  // Reveal the next word, resting at the end of a sentence.
  useEffect(() => {
    if (!wordsLeft) return;
    const previous = wordsIn(last.text)[last.shown - 1] || "";
    const pace = voice === "off" ? WORD_MS : SPOKEN_WORD_MS;
    const rest = voice === "off" && /[.:?!]$/.test(previous) ? 4 : 1;
    const timer = setTimeout(() => {
      lastWordAt.current = performance.now();
      dispatch({ type: "word" });
    }, pace * rest);
    return () => clearTimeout(timer);
  }, [wordsLeft, last, voice]);

  const waiting = Boolean(last?.role === "agent" && !last.text && !last.ended);
  useEffect(() => {
    if (!waiting) return;
    const timer = setTimeout(() => dispatch({ type: "failed" }), PATIENCE_MS);
    return () => clearTimeout(timer);
  }, [waiting]);

  const end = useCallback(() => {
    const ending = session.current;
    session.current = null;
    setVoice("off");
    setMuted(false);
    // A session that is still connecting is ended as soon as it is up.
    ending?.ready.then((conversation) => conversation.endSession(), () => {});
  }, []);

  useEffect(() => end, [end]);

  const connect = useCallback(
    (spoken) => {
      end();
      const mine = { spoken, conversation: null };
      const current = () => session.current === mine;
      const when = (handler) => (...args) => current() && handler(...args);
      const earlier = history.current
        .filter((message) => message.text)
        .map(({ role, text }) => `${role === "agent" ? "You" : "Visitor"}: ${text}`)
        .join("\n");

      mine.ready = import("@elevenlabs/client").then(({ Conversation }) => {
        if (!current()) throw new Error("Closed before connecting");
        return Conversation.startSession({
          agentId,
          textOnly: !spoken,
          // A typed chat opens with the visitor's question, not a greeting.
          ...(!spoken && {
            overrides: {
              agent: { firstMessage: "" },
              conversation: { textOnly: true },
            },
          }),
          stripAudioTags: true,
          clientTools: {
            show_work: ({ ids }) => {
              const known = String(ids).split(/[\s,]+/).filter((id) => cards[id]);
              if (!known.length) return "None of those ids exist.";
              if (current()) dispatch({ type: "cards", ids: known });
              return "The cards are on screen.";
            },
          },
          onMessage: when(({ role, message }) => {
            if (role === "agent") dispatch({ type: "reply", text: message });
            // Typed questions are already on screen.
            else if (spoken) dispatch({ type: "visitor", text: message });
          }),
          onAgentChatResponsePart: when(({ type, text }) => {
            if (!spoken && type === "delta" && text)
              dispatch({ type: "part", text });
          }),
          onAgentResponseCorrection: when(({ corrected_agent_response: text }) =>
            dispatch({ type: "corrected", text })
          ),
          onModeChange: when(({ mode }) => spoken && setVoice(mode)),
          onDisconnect: when(() => {
            session.current = null;
            setVoice("off");
            setMuted(false);
            dispatch({ type: "failed" });
          }),
        });
      });
      session.current = mine;
      mine.ready.then(
        (conversation) => {
          mine.conversation = conversation;
          if (earlier && current())
            conversation.sendContextualUpdate(`Earlier in this chat:\n${earlier}`);
        },
        () => {}
      );
      return mine;
    },
    [end]
  );

  const ask = useCallback(
    (question) => {
      setNotice("");
      dispatch({ type: "visitor", text: question });
      if (!agentId) {
        const sample = sampleFor(question);
        setTimeout(() => {
          dispatch({ type: "cards", ids: sample.cards });
          dispatch({ type: "reply", text: sample.text });
        }, 700);
        return;
      }
      const mine = session.current || connect(false);
      mine.ready.then(
        (conversation) => conversation.sendUserMessage(question),
        () => {
          if (session.current !== mine) return;
          session.current = null;
          dispatch({ type: "failed" });
        }
      );
    },
    [connect]
  );

  const talk = useCallback(() => {
    setNotice("");
    const mine = connect(true);
    setVoice("connecting");
    mine.ready.then(
      () => session.current === mine && setVoice((now) => (now === "connecting" ? "listening" : now)),
      (error) => {
        if (session.current !== mine) return;
        session.current = null;
        setVoice("off");
        setNotice(error?.name === "NotAllowedError" ? MIC_BLOCKED : OFFLINE);
      }
    );
  }, [connect]);

  const toggleMute = useCallback(() => {
    session.current?.conversation?.setMicMuted(!muted);
    setMuted(!muted);
  }, [muted]);

  // How far the portrait's mouth is open, from 0 to 1. In a voice session it
  // follows the sound. Otherwise two overlapping waves move it at an uneven,
  // spoken pace while words arrive, and it shuts in the pauses.
  const getLevel = useCallback(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return 0;
    const { spoken, conversation } = session.current || {};
    if (spoken) return Math.min(1, (conversation?.getOutputVolume() || 0) * 2.5);
    const now = performance.now();
    if (now - lastWordAt.current > 130) return 0;
    return Math.abs(Math.sin(now / 95) * Math.cos(now / 210));
  }, []);

  return { messages, busy, voice, muted, notice, ask, talk, end, toggleMute, getLevel };
}
