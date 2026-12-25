import React, { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import ArrowUpwardIcon from "@mui/icons-material/ArrowUpward";
import CloseIcon from "@mui/icons-material/Close";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import MicIcon from "@mui/icons-material/MicNone";
import MicOffIcon from "@mui/icons-material/MicOff";
import VolumeOffIcon from "@mui/icons-material/VolumeOff";
import VolumeUpIcon from "@mui/icons-material/VolumeUp";
import Orb from "./Orb";
import useAgentChat, { isWriting, wordsIn } from "./useAgentChat";
import { agentId, cardsFor, name, questions, tagline } from "../data/chat";
import "../styles/Chat.css";

const VOICE_STATUS = {
  connecting: "Connecting",
  listening: "Listening",
  speaking: "Speaking",
};

// One surface with three shapes: "pill" (the button), "ask" (questions and
// an input) and "full" (the conversation). CSS animates between them.
const Chat = () => {
  const [shape, setShape] = useState("pill");
  const chat = useAgentChat();
  const { messages, busy, voice, muted, sound } = chat;
  const [draft, setDraft] = useState("");
  const [askHeight, setAskHeight] = useState(0);

  const inputRef = useRef(null);
  const pillRef = useRef(null);
  const logRef = useRef(null);

  const open = shape !== "pill";
  const talking = voice !== "off";
  const last = messages[messages.length - 1];
  // Replies can be heard once there is an agent. A voice call always has sound.
  const canHear = Boolean(agentId) && !talking;

  // Closing the chat also hangs up, so the microphone never stays on.
  const close = () => {
    chat.stop();
    setShape("pill");
  };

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

  // A spoken reply can be interrupted; a written one is finished first.
  const waits = busy && !talking && !(sound && last.text);

  const ask = (question) => {
    const text = question.trim();
    if (!text || waits) return;
    setDraft("");
    setShape("full");
    chat.ask(text);
  };

  const asked = messages.filter((m) => m.role === "visitor").map((m) => m.text);
  const remaining = questions.filter((question) => !asked.includes(question));

  return createPortal(
    <>
      <div
        className={`chat-backdrop${open ? " chat-backdrop--open" : ""}`}
        onClick={close}
      />
      <section
        className={`chat chat--${shape}`}
        style={{ "--ask-height": `${askHeight}px` }}
        role={open ? "dialog" : undefined}
        aria-modal={open || undefined}
        aria-label={`Chat with ${name}, Nithin's AI`}
        onKeyDown={(event) => {
          if (open && event.key === "Escape") close();
        }}
      >
        <button
          ref={pillRef}
          className="chat-pill"
          inert={open}
          onClick={() => setShape(messages.length ? "full" : "ask")}
        >
          ask {name} about me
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
              <div className="chat-sound">
                {/* The whole orb is the easy target. The button under it does
                    the same and is the one keyboards and screen readers use. */}
                <div
                  className={`chat-orb${canHear ? " chat-orb--button" : ""}${
                    canHear && !sound ? " chat-orb--muted" : ""
                  }`}
                  onClick={canHear ? chat.toggleSound : undefined}
                >
                  <Orb getLevel={chat.getLevel} />
                  {canHear && (sound ? <VolumeUpIcon /> : <VolumeOffIcon />)}
                </div>
                {/* Keeps its place during a call, so the orb doesn't move. */}
                {agentId && (
                  <button
                    type="button"
                    style={{ visibility: canHear ? undefined : "hidden" }}
                    onClick={chat.toggleSound}
                  >
                    {sound ? "Mute" : "Unmute"}
                    <span className="visually-hidden"> {name}</span>
                  </button>
                )}
              </div>
              <div>
                <h2>{name}</h2>
                <div role="status">
                  {voice === "off" ? (
                    tagline.map((line) => <p key={line}>{line}</p>)
                  ) : (
                    <p>{muted ? "Your mic is off" : VOICE_STATUS[voice]}</p>
                  )}
                </div>
              </div>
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
              {chat.notice && <p className="chat-notice">{chat.notice}</p>}
              {!busy && !talking && remaining.length > 0 && (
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
              onClick={close}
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
          {agentId && !talking && (
            <button
              type="button"
              className="chat-talk"
              onClick={() => {
                setShape("full");
                chat.talk();
              }}
            >
              <MicIcon fontSize="small" />
              Talk
            </button>
          )}
          {/* Takes the place of Talk, so a second click can't hang up. */}
          {voice === "connecting" && (
            <button type="button" className="chat-talk" disabled>
              <MicIcon fontSize="small" />
              Connecting
            </button>
          )}
          {talking && voice !== "connecting" && (
            <>
              <button
                type="button"
                className="chat-talk"
                aria-label="Microphone"
                aria-pressed={!muted}
                onClick={chat.toggleMute}
              >
                {muted ? <MicOffIcon fontSize="small" /> : <MicIcon fontSize="small" />}
                {muted ? "Mic off" : "Mic on"}
              </button>
              <button type="button" className="chat-talk" onClick={chat.stop}>
                End
              </button>
            </>
          )}
          <button
            className="chat-send"
            aria-label="Send"
            disabled={!draft.trim() || waits}
          >
            <ArrowUpwardIcon fontSize="small" />
          </button>
        </form>

        {/* Screen readers get each written reply once, when it is complete.
            A spoken one is already heard. */}
        <div className="visually-hidden" aria-live="polite">
          {last?.role === "agent" && !busy && !talking && !sound ? last.text : ""}
        </div>
      </section>
    </>,
    document.body
  );
};

const Reply = (message) => {
  const words = wordsIn(message.text).slice(0, message.shown);
  const cards = cardsFor(message.text);
  const projects = cards.filter(({ image }) => image);
  const pages = cards.filter(({ image }) => !image);
  if (!words.length) {
    return isWriting(message) ? (
      <div className="chat-waiting" role="img" aria-label="Writing a reply">
        <i />
        <i />
        <i />
      </div>
    ) : null;
  }
  return (
    <div className="chat-reply">
      {projects.length > 0 && (
        <div className="chat-cards">
          {projects.map(({ title, image, href }, i) => (
            <Card key={title} title={title} image={image} href={href} delay={i * 60} />
          ))}
        </div>
      )}
      <p>
        {words.map((word, i) => (
          <React.Fragment key={i}>
            <span className="chat-word">{word.replace(/jarvis/i, name)}</span>{" "}
          </React.Fragment>
        ))}
      </p>
      {pages.length > 0 && !isWriting(message) && (
        <div className="chat-links">
          {pages.map(({ title, href }) => (
            <a
              key={title}
              className="chat-link"
              href={href}
              target="_blank"
              rel="noopener noreferrer"
            >
              {title}
              <OpenInNewIcon sx={{ fontSize: 16 }} />
            </a>
          ))}
        </div>
      )}
    </div>
  );
};

const Card = ({ title, image, href, delay }) => {
  const [loaded, setLoaded] = useState(false);
  return (
    <a
      className="chat-card"
      style={{ animationDelay: `${delay}ms` }}
      href={href}
      target="_blank"
      rel="noopener noreferrer"
    >
      <span className={`chat-card-image${loaded ? " is-loaded" : ""}`}>
        <img src={image} alt="" onLoad={() => setLoaded(true)} />
      </span>
      <span className="chat-card-title">{title}</span>
    </a>
  );
};

export default Chat;
