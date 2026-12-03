from django.contrib import admin
from django.urls import include, path

api_patterns = [
    path("", include("core.urls")),
    path("auth/", include("accounts.urls")),
    path("", include("exits.urls")),
    path("", include("healthcare.urls")),
    path("", include("notifications.urls")),
    path("manage/", include("core.manage_urls")),
]

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/", include(api_patterns)),
]
