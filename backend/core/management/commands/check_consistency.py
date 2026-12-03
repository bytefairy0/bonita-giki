from django.core.management.base import BaseCommand, CommandError

from core.consistency import RULES


class Command(BaseCommand):
    help = "Check cross-table rules (passes, movements, requests, alerts, profiles)."

    def handle(self, *args, **options):
        problems = 0
        for name, rule in RULES.items():
            found = list(rule())
            problems += len(found)
            status = (
                self.style.SUCCESS("ok")
                if not found
                else self.style.ERROR(f"{len(found)} problem(s)")
            )
            self.stdout.write(f"{name:<14} {status}")
            for problem in found:
                self.stdout.write(f"  - {problem}")
        if problems:
            raise CommandError(f"{problems} consistency problem(s) found.")
        self.stdout.write(self.style.SUCCESS("Database is consistent."))
