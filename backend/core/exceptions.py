"""
Consistent API error format.

Every error response has the shape:

    {"error": {"code": "<machine_code>", "message": "<human text>", "fields": {...}}}

"fields" is only present for validation errors and maps field names to messages.
"""

from rest_framework import exceptions, status
from rest_framework.views import exception_handler


def api_exception_handler(exc, context):
    response = exception_handler(exc, context)
    if response is None:
        # Not an API exception (a real bug): let Django return a 500 and log it.
        return None

    error = {"code": _error_code(exc, response.status_code), "message": _message(exc)}
    if isinstance(exc, exceptions.ValidationError):
        error["message"] = "Some of the submitted data is invalid."
        error["fields"] = (
            response.data
            if isinstance(response.data, dict)
            else {"non_field_errors": response.data}
        )

    response.data = {"error": error}
    return response


def _error_code(exc, status_code):
    if isinstance(exc, exceptions.APIException):
        codes = exc.get_codes()
        if isinstance(codes, str):
            return codes
    if status_code == status.HTTP_400_BAD_REQUEST:
        return "invalid"
    return "error"


def _message(exc):
    detail = getattr(exc, "detail", None)
    if isinstance(detail, str):
        return detail
    return str(exc)


class Conflict(exceptions.APIException):
    """The request is valid, but the resource's current state does not allow it."""

    status_code = status.HTTP_409_CONFLICT
    default_detail = "This action is not possible in the current state."
    default_code = "conflict"


class Gone(exceptions.APIException):
    status_code = status.HTTP_410_GONE
    default_detail = "This link has expired."
    default_code = "gone"
