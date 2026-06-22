# Generated manually for mark discrepancy notifications

import django.db.models.deletion
from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("core", "0013_reportsignature"),
    ]

    operations = [
        migrations.CreateModel(
            name="MarkDiscrepancyNotice",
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
                ("disputed_key", models.CharField(blank=True, default="", max_length=500)),
                ("updated_at", models.DateTimeField(auto_now=True)),
                (
                    "academic_year",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name="discrepancy_notices",
                        to="core.academicyear",
                    ),
                ),
                (
                    "material_section",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name="discrepancy_notices",
                        to="core.materialsection",
                    ),
                ),
            ],
        ),
        migrations.AddConstraint(
            model_name="markdiscrepancynotice",
            constraint=models.UniqueConstraint(
                fields=("material_section", "academic_year", "session_type"),
                name="uniq_mark_discrepancy_notice_context",
            ),
        ),
    ]
