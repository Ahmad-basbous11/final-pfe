# Generated manually for report signature persistence

import django.db.models.deletion
from django.conf import settings
from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("core", "0012_finalresult_second_round_flag"),
    ]

    operations = [
        migrations.CreateModel(
            name="ReportSignature",
            fields=[
                (
                    "id",
                    models.BigAutoField(
                        auto_created=True,
                        primary_key=True,
                        serialize=False,
                        verbose_name="ID",
                    ),
                ),
                (
                    "session_type",
                    models.CharField(
                        choices=[
                            ("partial", "Partial exam"),
                            ("first_final", "First final exam"),
                            ("second_final", "Second final exam"),
                        ],
                        max_length=15,
                    ),
                ),
                (
                    "role",
                    models.CharField(
                        blank=True,
                        choices=[
                            ("first", "First Corrector"),
                            ("second", "Second Corrector"),
                        ],
                        default="",
                        max_length=10,
                    ),
                ),
                (
                    "report_kind",
                    models.CharField(
                        choices=[
                            ("corrector", "Corrector marks sheet"),
                            ("final_average", "Final average sheet"),
                        ],
                        default="corrector",
                        max_length=20,
                    ),
                ),
                ("signed_date", models.DateField(blank=True, null=True)),
                ("signature_data", models.TextField(blank=True, default="")),
                ("updated_at", models.DateTimeField(auto_now=True)),
                (
                    "academic_year",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name="report_signatures",
                        to="core.academicyear",
                    ),
                ),
                (
                    "material_section",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name="report_signatures",
                        to="core.materialsection",
                    ),
                ),
                (
                    "user",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name="report_signatures",
                        to=settings.AUTH_USER_MODEL,
                    ),
                ),
            ],
            options={
                "ordering": ["-updated_at"],
            },
        ),
        migrations.AddConstraint(
            model_name="reportsignature",
            constraint=models.UniqueConstraint(
                fields=(
                    "user",
                    "material_section",
                    "academic_year",
                    "session_type",
                    "report_kind",
                ),
                name="uniq_report_signature_per_user_context",
            ),
        ),
    ]
