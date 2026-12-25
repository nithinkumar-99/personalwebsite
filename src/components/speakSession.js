// A session with the ElevenLabs agent that speaks its replies but never
// listens, so the browser doesn't ask for the microphone. The official client
// can't do that: its voice sessions always open the microphone. The messages
// are documented at https://elevenlabs.io/docs/agents-platform/api-reference/agents-platform/websocket
const ENDPOINT = "wss://api.elevenlabs.io/v1/convai/conversation?agent_id=";
const RATE = 16000;

// Plays the agent's audio, which arrives in pieces and ahead of time.
// Browsers only allow sound that a visitor asked for, so create and resume
// this from a click.
export const createSpeaker = () => {
  const context = new AudioContext({ sampleRate: RATE });
  const analyser = context.createAnalyser();
  analyser.fftSize = 512;
  analyser.connect(context.destination);
  const wave = new Float32Array(analyser.fftSize);
  const playing = new Set();
  let end = 0;

  return {
    // On iPhones, "playback" is heard even with the ring switch on silent.
    // It has to be let go again before the microphone can be used.
    resume() {
      if (navigator.audioSession) navigator.audioSession.type = "playback";
      context.resume().catch(() => {});
    },
    release() {
      this.clear();
      if (navigator.audioSession) navigator.audioSession.type = "auto";
    },
    play(base64, rate) {
      const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
      const samples = new Int16Array(bytes.buffer, 0, bytes.length >> 1);
      if (!samples.length) return;
      const buffer = context.createBuffer(1, samples.length, rate);
      buffer.copyToChannel(Float32Array.from(samples, (s) => s / 32768), 0);
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.connect(analyser);
      source.onended = () => playing.delete(source);
      end = Math.max(end, context.currentTime + 0.05);
      source.start(end);
      end += buffer.duration;
      playing.add(source);
    },
    clear() {
      playing.forEach((source) => source.stop());
      playing.clear();
      end = 0;
    },
    getVolume() {
      if (!playing.size) return 0;
      analyser.getFloatTimeDomainData(wave);
      return Math.sqrt(wave.reduce((sum, v) => sum + v * v, 0) / wave.length);
    },
  };
};

// Resolves, once connected, to the parts of the official client's
// conversation that the chat uses.
export const startSpeakSession = ({
  agentId,
  firstMessage,
  speaker,
  onReply,
  onDisconnect,
}) =>
  new Promise((resolve, reject) => {
    const socket = new WebSocket(ENDPOINT + agentId, ["convai"]);
    const send = (message) =>
      socket.readyState === WebSocket.OPEN && socket.send(JSON.stringify(message));
    let rate = RATE;
    // Every reply has a number, which all its pieces of audio carry.
    let latest = 0;
    let wanted = 0; // replies before this one were cut off
    let opened = false;
    let ended = false;

    const conversation = {
      sendUserMessage(text) {
        wanted = latest + 1;
        speaker.clear();
        send({ type: "user_message", text });
      },
      sendContextualUpdate: (text) => send({ type: "contextual_update", text }),
      getOutputVolume: speaker.getVolume,
      getInputVolume: () => 0,
      async endSession() {
        ended = true;
        speaker.clear();
        socket.close(1000);
      },
    };

    socket.onopen = () =>
      send({
        type: "conversation_initiation_client_data",
        conversation_config_override: { agent: { first_message: firstMessage } },
      });
    socket.onmessage = ({ data }) => {
      if (ended) return;
      const event = JSON.parse(data);
      switch (event.type) {
        case "conversation_initiation_metadata": {
          const format =
            event.conversation_initiation_metadata_event.agent_output_audio_format;
          const [codec, hertz] = format.split("_");
          if (codec !== "pcm") {
            ended = true;
            socket.close(1000);
            reject(new Error(`Can't play ${format}`));
            return;
          }
          rate = Number(hertz);
          opened = true;
          resolve(conversation);
          break;
        }
        case "ping":
          send({ type: "pong", event_id: event.ping_event.event_id });
          break;
        case "audio": {
          const { event_id: id, audio_base_64: audio } = event.audio_event;
          latest = Math.max(latest, id);
          if (id >= wanted && audio) speaker.play(audio, rate);
          break;
        }
        case "interruption":
          // Carries the number of the reply that comes next.
          wanted = event.interruption_event.event_id;
          speaker.clear();
          break;
        case "agent_response":
          onReply(event.agent_response_event.agent_response);
          break;
        default:
      }
    };
    socket.onclose = () => {
      if (!opened) reject(new Error("Closed before connecting"));
      else if (!ended) onDisconnect();
    };
  });
