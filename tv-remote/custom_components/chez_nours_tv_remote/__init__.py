"""Forward Hisense navigation keys to the Chez Nours kiosk."""

import asyncio
import logging
import re
from urllib.parse import urlsplit

from aiohttp import ClientError, ClientTimeout
from homeassistant.const import EVENT_HOMEASSISTANT_STOP
from homeassistant.core import callback
from homeassistant.helpers.aiohttp_client import async_get_clientsession

_LOGGER = logging.getLogger(__name__)
_KIOSK = "http://127.0.0.1:8080"
_TIMEOUT = ClientTimeout(total=1)
_PRESS = re.compile(r"(?:>>\s*)?0[1-9a-e]:44:([0-9a-f]{2})", re.IGNORECASE)
_KEYS = {
    "00": "Return",
    "01": "Up",
    "02": "Down",
    "03": "Left",
    "04": "Right",
    "0d": "Escape",
    "2b": "Return",
    "91": "Escape",
}


class _CecLogFilter(logging.Filter):
    """Read addressed TV keypresses through Home Assistant's existing adapter."""

    def __init__(self, loop, enqueue, original_level):
        super().__init__()
        self._loop = loop
        self._enqueue = enqueue
        self._original_level = original_level

    def filter(self, record):
        if record.levelno == logging.DEBUG:
            frame = _PRESS.fullmatch(record.getMessage().strip())
            if frame and (key := _KEYS.get(frame[1].lower())):
                self._loop.call_soon_threadsafe(self._enqueue, key)
        # Keep the extra CEC debug traffic out of the normal Home Assistant log.
        return record.levelno >= self._original_level


def _is_guide(url):
    if not isinstance(url, str):
        return False
    page = urlsplit(url)
    return (
        page.scheme == "https"
        and page.netloc == "chez-nours.com"
        and page.path in {"/tv-guide/", "/tv-guide/index.html"}
    )


async def _send_key(session, key):
    async with session.get(f"{_KIOSK}/kiosk_status", timeout=_TIMEOUT) as response:
        response.raise_for_status()
        if not _is_guide((await response.json()).get("current_url")):
            return

    async with session.post(
        f"{_KIOSK}/run_command",
        json={"cmd": f"xdotool key {key}"},
        timeout=_TIMEOUT,
    ) as response:
        response.raise_for_status()
        if not (await response.json()).get("success"):
            _LOGGER.warning("Kiosk Chromium did not accept the navigation key")


async def async_setup(hass, config):
    """Install the bridge and start processing keys in order."""
    session = async_get_clientsession(hass)
    keys = asyncio.Queue(maxsize=8)
    stopped = False

    def enqueue(key):
        if not stopped and not keys.full():
            keys.put_nowait(key)

    async def forward_keys():
        kiosk_unreachable = False
        while True:
            key = await keys.get()
            try:
                await _send_key(session, key)
            except (ClientError, TimeoutError, ValueError) as error:
                if not kiosk_unreachable:
                    _LOGGER.warning("Cannot forward TV keys to Kiosk Chromium: %s", error)
                kiosk_unreachable = True
            else:
                kiosk_unreachable = False

    task = hass.async_create_background_task(forward_keys(), "Chez Nours TV remote")
    loggers = [logging.getLogger(name) for name in ("pycec", "pycec.network")]
    bindings = [
        (logger, logger.level, _CecLogFilter(hass.loop, enqueue, logger.getEffectiveLevel()))
        for logger in loggers
    ]
    for logger, _, log_filter in bindings:
        logger.addFilter(log_filter)
        logger.setLevel(logging.DEBUG)

    @callback
    def stop(event):
        nonlocal stopped
        stopped = True
        for logger, level, log_filter in bindings:
            logger.removeFilter(log_filter)
            if logger.level == logging.DEBUG:
                logger.setLevel(level)
        task.cancel()

    hass.bus.async_listen_once(EVENT_HOMEASSISTANT_STOP, stop)
    _LOGGER.info("Chez Nours TV remote relay is ready")
    return True
