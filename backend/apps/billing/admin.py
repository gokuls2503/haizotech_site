from django.contrib import admin

from .models import BankAccount, BankTransaction, Expense, Invoice, Payment, Quotation, Receivable

admin.site.register([Quotation, Invoice, Payment, Expense, BankAccount, BankTransaction, Receivable])
