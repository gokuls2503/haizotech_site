from django.contrib import admin

from .models import Expense, Invoice, Payment, Quotation

admin.site.register([Quotation, Invoice, Payment, Expense])
