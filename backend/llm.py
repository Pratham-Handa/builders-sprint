import json
import logging
import os
import re
import uuid

from emergentintegrations.llm.chat import ImageContent, LlmChat, StreamDone, TextDelta, UserMessage

log = logging.getLogger(__name__)
MODEL = ("anthropic", "claude-haiku-5-5")


def _extract_json(text: str):
    text = text.strip()
    text = re.sub(r"^```(?:json)?|```$", "", text, flags=re.M).strip()
    start, end = text.find("{"), text.rfind("}")
    if start < 0 or end <= start:
        raise ValueError("no JSON object in model output")
    return json.loads(text[start:end + 1])


async def llm_text(system: str, prompt: str, model=MODEL, images=None) -> str:
    chat = LlmChat(
        api_key=os.environ["EMERGENT_LLM_KEY"],
        session_id=f"wingtern-{uuid.uuid4()}",
        system_message=system,
    ).with_model(*model)
    out = ""
    async for ev in chat.stream_message(UserMessage(text=prompt, file_contents=[ImageContent(i) for i in (images or [])])):
        if isinstance(ev, TextDelta):
            out += ev.content
        elif isinstance(ev, StreamDone):
            break
    return out


async def llm_json(system: str, prompt: str, model=MODEL, attempts: int = 2, images=None) -> dict:
    last = None
    for i in range(attempts):
        try:
            return _extract_json(await llm_text(system + "\nRespond with a single valid JSON object only, no prose.", prompt, model, images))
        except Exception as exc:  # retry once on transient or malformed output
            last = exc
            log.warning("llm_json attempt %s failed: %s", i + 1, exc)
    raise RuntimeError(f"LLM call failed: {last}")
