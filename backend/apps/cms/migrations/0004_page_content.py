from django.db import migrations, models


def move_hero(apps, schema_editor):
    """The home page headline moves from site settings to the home page's own content."""
    s = apps.get_model("cms", "SiteSettings").objects.filter(pk=1).first()
    if not s:
        return
    hero = {"eyebrow": s.hero_eyebrow, "title": s.hero_title, "body": s.hero_subtitle}
    hero = {k: v for k, v in hero.items() if v}
    if hero:
        apps.get_model("cms", "PageContent").objects.create(key="home", data={"hero": hero})


class Migration(migrations.Migration):

    dependencies = [("cms", "0003_registered_address")]

    operations = [
        migrations.CreateModel(
            name="PageContent",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
                ("key", models.CharField(max_length=20, unique=True, choices=[
                    ("global", "Header, footer & shared"), ("home", "Home"), ("services", "Services & Solutions"),
                    ("products", "Products"), ("about", "About"), ("careers", "Careers"), ("blog", "Blog"),
                    ("contact", "Contact"), ("legal", "Privacy & terms"),
                ])),
                ("data", models.JSONField(blank=True, default=dict)),
            ],
            options={"ordering": ["key"], "verbose_name_plural": "page content"},
        ),
        migrations.AddField(
            model_name="product",
            name="use_animation",
            field=models.BooleanField(default=True, help_text="Show the built-in animation (if there is one) instead of the image"),
        ),
        migrations.RunPython(move_hero, migrations.RunPython.noop),
        migrations.RemoveField(model_name="sitesettings", name="hero_eyebrow"),
        migrations.RemoveField(model_name="sitesettings", name="hero_title"),
        migrations.RemoveField(model_name="sitesettings", name="hero_highlight"),
        migrations.RemoveField(model_name="sitesettings", name="hero_subtitle"),
    ]
