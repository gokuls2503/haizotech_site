from django.db import migrations, models


def split_addresses(apps, schema_editor):
    """The Udyam Nagar address becomes the registered one; Sarada Mill Road is the working one."""
    SiteSettings = apps.get_model("cms", "SiteSettings")
    for s in SiteSettings.objects.filter(address__contains="Udyam Nagar"):
        s.registered_address = s.address
        s.address = "23/2, Sarada Mill Road, Sundarapuram, Coimbatore, Tamil Nadu 641024, India"
        s.save()


class Migration(migrations.Migration):

    dependencies = [("cms", "0002_case_study")]

    operations = [
        migrations.AlterField(
            model_name="sitesettings",
            name="address",
            field=models.TextField(blank=True, help_text="Working address, shown across the site"),
        ),
        migrations.AddField(
            model_name="sitesettings",
            name="registered_address",
            field=models.TextField(blank=True, help_text="Shown in the footer"),
        ),
        migrations.RunPython(split_addresses, migrations.RunPython.noop),
    ]
