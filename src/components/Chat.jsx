import React, { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import ArrowUpwardIcon from "@mui/icons-material/ArrowUpward";
import CloseIcon from "@mui/icons-material/Close";
import AsciiPortrait from "./AsciiPortrait";
import { answerFor, questions } from "../data/chat";
import "../styles/Chat.css";

const THINKING_MS = 700;
const WORD_MS = 65;

// One surface with three shapes: "pill" (the button), "ask" (questions and
// an input) and "full" (the conversation). CSS animates between them.
const Chat = () => {
  const [shape, setShape] = useState("pill");
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState("");
  const [askHeight, setAskHeight] = useState(0);

  const inputRef = useRef(null);
  const pillRef = useRef(null);
  const logRef = useRef(null);
  const timerRef = useRef(0);
  const lastWordAt = useRef(-Infinity);

  const open = shape !== "pill";
  const last = messages[messages.length - 1];
  const busy = Boolean(last && !last.done);

  useEffect(() => () => clearTimeout(timerRef.current), []);

  // The page behind can't be focused, clicked or scrolled while this is open.
  useEffect(() => {
    if (!open) return;
    const page = document.getElementById("root");
    const pill = pillRef.current;
    page.inert = true;
    document.documentElement.classList.add("chat-open");
    inputRef.current.focus({ preventScroll: true });
    return () => {
      page.inert = false;
      document.documentElement.classList.remove("chat-open");
      // The pill can only take focus once React has made it reachable again.
      requestAnimationFrame(() => pill.focus({ preventScroll: true }));
    };
  }, [open]);

  useEffect(() => {
    const log = logRef.current;
    if (log) log.scrollTop = log.scrollHeight;
  }, [messages, shape]);

  // The panel is as tall as its questions, which wrap on narrow screens.
  const measureAsk = useCallback((node) => {
    if (!node) return;
    const observer = new ResizeObserver(() => setAskHeight(node.offsetHeight));
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const ask = (question) => {
    const text = question.trim();
    if (!text || busy) return;
    const answer = answerFor(text);
    const words = answer.text.split(" ");
    const replaceLast = (reply) =>
      setMessages((all) => [...all.slice(0, -1), reply]);

    const speak = (count) => {
      const done = count >= words.length;
      lastWordAt.current = performance.now();
      replaceLast({
        role: "agent",
        words: words.slice(0, count),
        cards: answer.cards,
        done,
      });
      if (!done) {
        // Rest at the end of a sentence, as a speaker would.
        const pause = /[.:?]$/.test(words[count - 1]) ? 4 : 1;
        timerRef.current = setTimeout(speak, WORD_MS * pause, count + 1);
      }
    };

    setDraft("");
    setShape("full");
    setMessages((all) => [
      ...all,
      { role: "visitor", text, done: true },
      { role: "agent", words: [], cards: [], done: false },
    ]);
    timerRef.current = setTimeout(speak, THINKING_MS, 1);
  };

  // Two overlapping waves, so the mouth moves at an uneven, spoken pace while
  // words arrive and shuts in the pauses. A live voice would return its
  // output volume here instead.
  const getLevel = useCallback(() => {
    const now = performance.now();
    if (now - lastWordAt.current > 130) return 0;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return 0;
    return Math.abs(Math.sin(now / 95) * Math.cos(now / 210));
  }, []);

  const asked = messages.filter((m) => m.role === "visitor").map((m) => m.text);
  const remaining = questions.filter((question) => !asked.includes(question));

  return createPortal(
    <>
      <div
        className={`chat-backdrop${open ? " chat-backdrop--open" : ""}`}
        onClick={() => setShape("pill")}
      />
      <section
        className={`chat chat--${shape}`}
        style={{ "--ask-height": `${askHeight}px` }}
        role={open ? "dialog" : undefined}
        aria-modal={open || undefined}
        aria-label="Chat about Nithin's work"
        onKeyDown={(event) => {
          if (open && event.key === "Escape") setShape("pill");
        }}
      >
        <button
          ref={pillRef}
          className="chat-pill"
          inert={open}
          onClick={() => setShape(messages.length ? "full" : "ask")}
        >
          ask about my work
        </button>

        <div className="chat-ask" ref={measureAsk} inert={shape !== "ask"}>
          {questions.map((question) => (
            <button key={question} onClick={() => ask(question)}>
              {question}
            </button>
          ))}
        </div>

        {shape === "full" && (
          <>
            <aside className="chat-face">
              <AsciiPortrait fixedSize={280} getLevel={getLevel} />
              <p>An AI answers here, from my resume and projects.</p>
            </aside>
            <div className="chat-log" ref={logRef} tabIndex={0} role="region" aria-label="Conversation">
              {messages.map((message, i) =>
                message.role === "visitor" ? (
                  <p key={i} className="chat-visitor">
                    {message.text}
                  </p>
                ) : (
                  <Reply key={i} {...message} />
                )
              )}
              {!busy && remaining.length > 0 && (
                <div className="chat-more">
                  {remaining.map((question) => (
                    <button key={question} onClick={() => ask(question)}>
                      {question}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <button
              className="chat-close"
              aria-label="Close chat"
              onClick={() => setShape("pill")}
            >
              <CloseIcon fontSize="small" />
            </button>
          </>
        )}

        <form
          className="chat-composer"
          inert={!open}
          onSubmit={(event) => {
            event.preventDefault();
            ask(draft);
          }}
        >
          <input
            ref={inputRef}
            value={draft}
            maxLength={300}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="Ask me anything"
            aria-label="Your question"
            autoComplete="off"
            enterKeyHint="send"
          />
          <button aria-label="Send" disabled={!draft.trim() || busy}>
            <ArrowUpwardIcon fontSize="small" />
          </button>
        </form>

        {/* Screen readers get each reply once, when it is complete. */}
        <div className="visually-hidden" aria-live="polite">
          {last?.role === "agent" && last.done ? last.words.join(" ") : ""}
        </div>
      </section>
    </>,
    document.body
  );
};

const Reply = ({ words, cards }) => {
  if (!words.length) {
    return (
      <div className="chat-waiting" role="img" aria-label="Writing a reply">
        <i />
        <i />
        <i />
      </div>
    );
  }
  return (
    <div className="chat-reply">
      {cards.length > 0 && (
        <div className="chat-cards">
          {cards.map((card, i) => (
            <Card key={card.title} {...card} delay={i * 60} />
          ))}
        </div>
      )}
      <p>
        {words.map((word, i) => (
          <React.Fragment key={i}>
            <span className="chat-word">{word}</span>{" "}
          </React.Fragment>
        ))}
      </p>
    </div>
  );
};

const Card = ({ title, image, href, delay }) => {
  const [loaded, setLoaded] = useState(false);
  return (
    <a
      className={`chat-card${image ? "" : " chat-card--plain"}`}
      style={{ animationDelay: `${delay}ms` }}
      href={href}
      target="_blank"
      rel="noopener noreferrer"
    >
      {image && (
        <span className={`chat-card-image${loaded ? " is-loaded" : ""}`}>
          <img src={image} alt="" onLoad={() => setLoaded(true)} />
        </span>
      )}
      <span className="chat-card-title">{title}</span>
    </a>
  );
};

export default Chat;
