"""
Session authentication endpoints. Contracts: docs/api/README.md ("Authentication contracts").
"""

from django.contrib.auth import authenticate, login, logout
from django.http import JsonResponse
from django.utils.decorators import method_decorator
from django.views.decorators.csrf import csrf_protect, ensure_csrf_cookie
from rest_framework import serializers, status
from rest_framework.exceptions import APIException
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from audit.services import record_action

from .serializers import CurrentUserSerializer


class LoginSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(trim_whitespace=False, max_length=128)


class InvalidCredentials(APIException):
    status_code = status.HTTP_400_BAD_REQUEST
    default_detail = "Email or password is incorrect."
    default_code = "invalid_credentials"


@method_decorator(ensure_csrf_cookie, name="dispatch")
class CsrfView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]

    def get(self, request):
        return Response(status=status.HTTP_204_NO_CONTENT)


# DRF exempts views from CSRF for anonymous users; login must still be
# protected, otherwise another site could sign a victim into an attacker's account.
@method_decorator(csrf_protect, name="dispatch")
class LoginView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "login"

    def post(self, request):
        data = LoginSerializer(data=request.data)
        data.is_valid(raise_exception=True)

        user = authenticate(
            request,
            email=data.validated_data["email"].lower(),
            password=data.validated_data["password"],
        )
        # authenticate() already returns None for inactive users, so a disabled
        # account gets the same generic message as a wrong password.
        if user is None:
            raise InvalidCredentials()

        login(request, user)  # rotates the session id
        record_action(user, "auth.login", user)
        return Response(CurrentUserSerializer(user).data)


class LogoutView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        record_action(request.user, "auth.logout", request.user)
        logout(request)
        return Response(status=status.HTTP_204_NO_CONTENT)


class MeView(APIView):
    """
    The signed-in user, or `null` for a visitor. Answering 200 for visitors
    (rather than 403) keeps the expected "not signed in" check out of the
    browser console's error log.
    """

    permission_classes = [AllowAny]

    def get(self, request):
        if not request.user.is_authenticated:
            # DRF renders None as an empty body; send an explicit JSON null.
            return JsonResponse(None, safe=False)
        return Response(CurrentUserSerializer(request.user).data)
