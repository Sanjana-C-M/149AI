OK_TEMPLATE = (
    "{stop} நிறுத்தத்திற்கு அடுத்த 40H பஸ் {minutes} நிமிடத்தில் வரும். "
    "இது திட்டமிட்ட நேரம், நேரடி கண்காணிப்பு அல்ல."
)

NO_SERVICE_TEMPLATE = (
    "{stop} நிறுத்தத்திற்கு இன்று இனி 40H பஸ் சேவை இல்லை. "
    "இது திட்டமிட்ட அட்டவணை தகவல், நேரடி கண்காணிப்பு அல்ல."
)

UNKNOWN_STOP_REPLY = (
    "40H வழித்தடத்தில் நீங்கள் எந்த நிறுத்தத்தில் இருக்கிறீர்கள்? "
    "பட்டியலில் உள்ள நிறுத்தத்தின் பெயரைக் கூறவும்."
)


def format_ok_reply(stop: str, minutes: int) -> str:
    """Format the Tamil reply for an upcoming scheduled 40H departure."""
    return OK_TEMPLATE.format(stop=stop, minutes=minutes)


def format_no_service_reply(stop: str) -> str:
    """Format the polite Tamil reply when no scheduled departures remain today."""
    return NO_SERVICE_TEMPLATE.format(stop=stop)


def format_unknown_stop_reply() -> str:
    """Return the Tamil follow-up question asking which 40H stop the rider is at."""
    return UNKNOWN_STOP_REPLY
