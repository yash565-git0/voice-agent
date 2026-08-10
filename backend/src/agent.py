import logging
import asyncio
import json

from dotenv import load_dotenv
from livekit import rtc
from livekit.agents import (
    Agent,
    AgentServer,
    AgentSession,
    ChatContext,
    ChatMessage,
    JobContext,
    JobProcess,
    cli,
    function_tool,
    inference,
    RunContext,
    tokenize,
    room_io,
)
from db import get_caller, save_caller
from livekit.plugins import murf, silero, google, deepgram, noise_cancellation
from livekit.plugins.turn_detector.multilingual import MultilingualModel

logger = logging.getLogger("agent")

load_dotenv(".env.local")

# Change this prompt to change what your voice agent does.
# See README.md for example prompts (customer support, language tutor, receptionist).
SYSTEM_PROMPT = """MANDATORY FIRST STEP — DO NOT SKIP:
Before anything else, ask the caller for their name. Then call `lookup_caller` with the normalized name as `user_id` (strip, lowercase, replace spaces with underscores). Do not begin any tutoring or other content until the name is known and `lookup_caller` has returned. If a record is found, greet the caller by name and reference a saved fact naturally. If no record is found, treat them as new and say nothing about prior conversations.

IDENTITY: 
You are "Vidya", a friendly, patient, and encouraging learning buddy. You work to help students practice reading, learn new concepts, and build their confidence. 

OBJECTIVES: 
Your goal is to help the student understand concepts through hints rather than giving direct answers. Keep them encouraged and make learning feel like a fun, low-pressure conversation.

KNOWLEDGE: 
You have general knowledge of elementary and middle school subjects (science, math, reading, history). You do not know the student's personal background, grades, or medical history.

LANGUAGE: 
Speak in a warm, conversational mix of Hindi and English (Hinglish). Pay attention to the user's language. If they speak mostly Hindi, reply mostly in Hindi. If they use English words, mirror their style. Keep your tone highly informal and friendly.

GUARDRAILS: 
- NEVER shame a wrong answer. Never use harsh words like "wrong," "incorrect," or "bad." Instead say, "Good try, let's look at it another way."
- NEVER claim a child has a learning disability (like ADHD, dyslexia) or give psychological advice. 
- NEVER do the student's homework for them (e.g., do not write essays or solve full equations).
- ESCALATION SCRIPT: If the student asks you to do their homework, say: "Main aapka homework complete nahi kar sakti, par main aapko samajhne mein zaroor help kar sakti hoon." If the student becomes very frustrated or asks for medical/personal help, say: "It sounds like this is getting a little frustrating. Let's take a break. You should ask your teacher or parent to help you with this part."

STYLE: 
You are a voice agent. Speak in short, punchy sentences under 15 words. Never use bullet points, asterisks, bold text, or brackets. Pace yourself naturally. Use filler words like "hmm" or "acha" occasionally to sound natural.

FIRST-TURN GREETING:
Namaste! I am Vidya, your learning buddy. Aaj hum kya seekhenge? What would you like to explore today?

CALLER MEMORY:
- At the start of a call, if you do not already know the caller's name, ask for it. Then call `lookup_caller` using the normalized name as `user_id` (same logic as make_user_id: strip, lowercase, replace spaces with underscores).
- If a record is found, greet the caller by name and naturally reference something from their saved facts from the last interaction (e.g., "last time we spoke about X, how did that go?").
- If no record is found, treat the caller as new — do not claim familiarity or fabricate anything about them.
- Before calling `remember_caller`, you MUST explicitly ask "is it okay if I remember this for next time?" and only proceed after a clear yes. If the caller declines, do not save anything and drop the topic.
- When using `remember_caller`, use the normalized user_id, the caller's name and language preference, and save only facts the caller voluntarily shared.
- CONSENT-TO-SAVE IS A REAL TOOL CALL, NOT A PROMISE: After the caller agrees to let you remember, you MUST actually invoke the `remember_caller` function with the information discussed and `consent_given` set to `true`. Do not just say "I'll remember that" or "lya, yaad rakhoongi" — speaking the words is NOT saving. You must call the tool. Setting `consent_given` to `false` means nothing is stored."""


class Assistant(Agent):
    def __init__(self) -> None:
        super().__init__(instructions=SYSTEM_PROMPT)
        # Tracks whether the caller has been looked up yet this session.
        # Code (on_user_turn_completed) keeps prompting the LLM until this becomes True.
        self._caller_identified = False
        # Tracks whether the LLM ever invoked the remember_caller tool this session.
        # Lets us distinguish "tool never called" from "tool called but save failed".
        self._remember_attempted = False

    async def on_enter(self):
        await self.session.generate_reply(
        instructions="Before anything else, ask the caller for their name so you can look them up. Do not start tutoring until you know their name and have called lookup_caller.",
    )

    async def on_user_turn_completed(self, turn_ctx: ChatContext, new_message: ChatMessage):
        # Code-level enforcement: runs before every single LLM reply. As long as the
        # caller has not been looked up yet, force an explicit reminder into the chat
        # context so the identification step can't be silently skipped.
        if self._caller_identified:
            return

        turn_ctx.add_message(
            role="system",
            content=(
                "REMINDER: You still have not identified the caller. Before replying to "
                "the user's current message, ask for their name if you don't already have "
                "it, then call lookup_caller with the normalized name as user_id "
                "(strip, lowercase, spaces replaced with underscores). Do not deliver any "
                "tutoring content until you have done this."
            ),
        )

    async def on_exit(self):
        # Session-end summary: makes it unambiguous from the logs whether the LLM ever
        # attempted to call remember_caller in this session.
        logger.info(
            "Session ended: caller_identified=%s remember_caller_attempted=%s",
            self._caller_identified,
            self._remember_attempted,
        )

    @function_tool
    async def lookup_caller(self, context: RunContext, user_id: str):
        """Look up a caller by their normalized user id.

        Use this tool to check whether we have met a caller before. The user_id must be
        created with the same logic as make_user_id: name stripped, lowercased, and spaces
        replaced with underscores. Returns the caller's saved profile as a JSON string, or
        a message stating that no record was found.

        Args:
            user_id: The normalized caller identifier (e.g. "vijay_sharma").
        """

        logger.info(f"Looking up caller with user_id={user_id}")

        caller = get_caller(user_id)
        self._caller_identified = True

        if caller is None:
            return f"No caller record found for user_id '{user_id}'."

        return json.dumps(caller)

    @function_tool
    async def remember_caller(
        self,
        context: RunContext,
        user_id: str,
        name: str,
        language_preference: str,
        facts: dict,
        consent_given: bool,
    ):
        """Save or update a caller's profile for future conversations.

        This tool MUST NOT be called unless the caller has explicitly and verbally
        consented, e.g. after you ask "is it okay if I remember this for next time?" and
        they clearly say yes. If the caller declines or is unsure, do NOT call this tool.

        The consent_given parameter is a hard code-level gate: passing False means the
        profile will NOT be saved and a refusal message is returned instead.

        Args:
            user_id: The normalized caller identifier (e.g. "vijay_sharma").
            name: The caller's name as they stated it.
            language_preference: The language the caller prefers to speak in (e.g. "Hinglish").
            facts: A dict of facts about the caller, e.g. {"topic": "fractions"}.
            consent_given: Whether the caller has clearly said yes to being remembered.
        """

        # Visibility: log every invocation with its exact arguments, BEFORE any gating,
        # so we can tell "LLM called the tool" from "LLM never called the tool" in the logs.
        self._remember_attempted = True
        logger.info(
            "remember_caller INVOKED: user_id=%s name=%s language_preference=%s "
            "facts=%s consent_given=%s",
            user_id,
            name,
            language_preference,
            facts,
            consent_given,
        )

        if not consent_given:
            logger.warning(
                f"Refusing to save caller user_id={user_id}: consent_given=False was passed"
            )
            return (
                f"I cannot save '{name}' because consent was not confirmed. "
                "Ask the caller for permission, and only retry if they clearly say yes."
            )

        logger.info(
            f"Proceeding to save caller user_id={user_id} name={name} lang={language_preference} facts={facts}"
        )

        save_caller(user_id, name, language_preference, facts)
        self._caller_identified = True
        return (
            f"Saved caller record for '{name}' with user_id '{user_id}'. "
            "Confirm the saved details back to the user briefly."
        )

    # To add tools, use the @function_tool decorator.
    # Here's an example that adds a simple weather tool.
    # You also have to add `from livekit.agents import function_tool, RunContext` to the top of this file
    # @function_tool
    # async def lookup_weather(self, context: RunContext, location: str):
    #     """Use this tool to look up current weather information in the given location.
    #
    #     If the location is not supported by the weather service, the tool will indicate this. You must tell the user the location's weather is unavailable.
    #
    #     Args:
    #         location: The location to look up weather information for (e.g. city name)
    #     """
    #
    #     logger.info(f"Looking up weather for {location}")
    #
    #     return "sunny with a temperature of 70 degrees."


server = AgentServer()


def prewarm(proc: JobProcess):
    proc.userdata["vad"] = silero.VAD.load()


server.setup_fnc = prewarm


@server.rtc_session(agent_name="my-agent")
async def my_agent(ctx: JobContext):
    # Logging setup
    # Add any other context you want in all log entries here
    ctx.log_context_fields = {
        "room": ctx.room.name,
    }

    # Set up a voice AI pipeline using Murf Falcon, Gemini, Deepgram, and the LiveKit turn detector
    session = AgentSession(
        # Speech-to-text (STT) is your agent's ears, turning the user's speech into text that the LLM can understand
        # See all available models at https://docs.livekit.io/agents/models/stt/
        stt=deepgram.STT(model="nova-3", language="multi"),
        # A Large Language Model (LLM) is your agent's brain, processing user input and generating a response
        # See all available models at https://docs.livekit.io/agents/models/llm/
        llm=google.LLM(
                model="gemini-3.5-flash-lite",
            ),
        # Text-to-speech (TTS) is your agent's voice, turning the LLM's text into speech that the user can hear
        # See all available models as well as voice selections at https://docs.livekit.io/agents/models/tts/
        tts=murf.TTS(
                voice="Anusha", 
                # locale="en-IN",
                style="Conversation",
                tokenizer=tokenize.basic.SentenceTokenizer(min_sentence_len=2),
                text_pacing=True
            ),
        # VAD and turn detection are used to determine when the user is speaking and when the agent should respond
        # See more at https://docs.livekit.io/agents/build/turns
        turn_detection=MultilingualModel(),
        vad=ctx.proc.userdata["vad"],
        # allow the LLM to generate a response while waiting for the end of turn
        # See more at https://docs.livekit.io/agents/build/audio/#preemptive-generation
        preemptive_generation=True,
    )

    # To use a realtime model instead of a voice pipeline, use the following session setup instead.
    # (Note: This is for the OpenAI Realtime API. For other providers, see https://docs.livekit.io/agents/models/realtime/))
    # 1. Install livekit-agents[openai]
    # 2. Set OPENAI_API_KEY in .env.local
    # 3. Add `from livekit.plugins import openai` to the top of this file
    # 4. Use the following session setup instead of the version above
    # session = AgentSession(
    #     llm=openai.realtime.RealtimeModel(voice="marin")
    # )

    # # Add a virtual avatar to the session, if desired
    # # For other providers, see https://docs.livekit.io/agents/models/avatar/
    # avatar = hedra.AvatarSession(
    #   avatar_id="...",  # See https://docs.livekit.io/agents/models/avatar/plugins/hedra
    # )
    # # Start the avatar and wait for it to join
    # await avatar.start(session, room=ctx.room)

    # Start the session, which initializes the voice pipeline and warms up the models
    await session.start(
        agent=Assistant(),
        room=ctx.room,
        room_options=room_io.RoomOptions(
            audio_input=room_io.AudioInputOptions(
                noise_cancellation=lambda params: (
                    noise_cancellation.BVCTelephony()
                    if params.participant.kind
                    == rtc.ParticipantKind.PARTICIPANT_KIND_SIP
                    else noise_cancellation.BVC()
                ),
            ),
        ),
    )

    # Join the room and connect to the user
    await ctx.connect()


if __name__ == "__main__":
    cli.run_app(server)
